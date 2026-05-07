package com.ssafy.s201.lru.counselor.infrastructure;

import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionCalendarItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameResponse;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CounselorDashboardRepository {

    private static final String GENERATED_GAME_IDS = "1, 2, 4, 5, 6";
    private static final String DIRECT_RESULT_GAME_IDS = "3, 7, 8, 9, 10, 11, 12";

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public CounselorDashboardRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Optional<ChildRecord> findChild(long childId) {
        String sql = """
                SELECT child_id, name
                FROM public.children
                WHERE child_id = :childId
                """;

        List<ChildRecord> children = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("childId", childId),
                (rs, rowNum) -> new ChildRecord(
                        rs.getLong("child_id"),
                        rs.getString("name")
                )
        );
        return children.stream().findFirst();
    }

    public FocusAverage findFocusAverage(long childId, LocalDate fromDate, LocalDate toDate) {
        StringBuilder sql = new StringBuilder("""
                SELECT
                    AVG(avg_engagement_score) AS focus_score,
                    MAX(created_at) AS measured_at
                FROM public.training_session_attention_summaries
                WHERE child_id = :childId
                  AND scope_type = 'SESSION'
                """);
        MapSqlParameterSource params = dateParams(childId, fromDate, toDate);
        appendDateFilter(sql, "created_at", fromDate, toDate);

        return jdbcTemplate.queryForObject(sql.toString(), params, (rs, rowNum) -> new FocusAverage(
                nullableDouble(rs, "focus_score"),
                localDateTime(rs, "measured_at")
        ));
    }

    public List<DomainAverage> findDomainAverages(long childId, LocalDate fromDate, LocalDate toDate) {
        String sql = domainScoreCte(fromDate, toDate) + """
                SELECT
                    domain_id,
                    domain_code,
                    AVG(score) * 100.0 AS score,
                    MAX(measured_at) AS measured_at
                FROM result_scores
                GROUP BY domain_id, domain_code
                """;

        return jdbcTemplate.query(
                sql,
                dateParams(childId, fromDate, toDate),
                (rs, rowNum) -> new DomainAverage(
                        rs.getLong("domain_id"),
                        rs.getString("domain_code"),
                        nullableDouble(rs, "score"),
                        localDateTime(rs, "measured_at")
                )
        );
    }

    public List<TrainingSessionCalendarItemResponse> findCompletedSessionsForCalendar(
            long childId,
            LocalDate monthStart,
            LocalDate nextMonthStart
    ) {
        String sql = """
                SELECT
                    training_session_id,
                    ended_at,
                    created_at
                FROM public.training_sessions
                WHERE child_id = :childId
                  AND status = 'COMPLETED'
                  AND ended_at >= :monthStart
                  AND ended_at < :nextMonthStart
                ORDER BY ended_at ASC, training_session_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("monthStart", monthStart.atStartOfDay())
                        .addValue("nextMonthStart", nextMonthStart.atStartOfDay()),
                (rs, rowNum) -> new TrainingSessionCalendarItemResponse(
                        rs.getLong("training_session_id"),
                        localDateTime(rs, "ended_at"),
                        localDateTime(rs, "created_at")
                )
        );
    }

    public List<DomainGameResponse> findGamesByDomain(long domainId) {
        String sql = """
                SELECT
                    game_id,
                    domain_id,
                    game_code,
                    name_ko
                FROM public.games
                WHERE domain_id = :domainId
                  AND is_active = 1
                ORDER BY sort_order ASC, game_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("domainId", domainId),
                (rs, rowNum) -> new DomainGameResponse(
                        rs.getLong("game_id"),
                        rs.getLong("domain_id"),
                        rs.getString("game_code"),
                        rs.getString("name_ko")
                )
        );
    }

    private String domainScoreCte(LocalDate fromDate, LocalDate toDate) {
        StringBuilder generatedDateFilter = new StringBuilder();
        StringBuilder directDateFilter = new StringBuilder();
        appendDateFilter(generatedDateFilter, "COALESCE(ts.started_at, ts.created_at)", fromDate, toDate);
        appendDateFilter(directDateFilter, "COALESCE(ts.started_at, ts.created_at)", fromDate, toDate);

        return """
                WITH result_scores AS (
                    SELECT
                        tsg.domain_id,
                        gd.domain_code,
                        COALESCE(ts.started_at, ts.created_at)::date AS measured_date,
                        COALESCE(ts.started_at, ts.created_at) AS measured_at,
                        CASE
                            WHEN LOWER(trial.value ->> 'isCorrect') = 'true' THEN 1.0
                            ELSE 0.0
                        END AS score
                    FROM public.training_session_problem_results pr
                    INNER JOIN public.training_session_games tsg
                        ON tsg.session_game_id = pr.session_game_id
                    INNER JOIN public.training_sessions ts
                        ON ts.training_session_id = pr.training_session_id
                    LEFT JOIN public.game_domains gd
                        ON gd.domain_id = tsg.domain_id
                    CROSS JOIN LATERAL jsonb_array_elements(
                        CASE
                            WHEN jsonb_typeof(pr.result_payload -> 'trials') = 'array'
                                THEN pr.result_payload -> 'trials'
                            ELSE '[]'::jsonb
                        END
                    ) AS trial(value)
                    WHERE ts.child_id = :childId
                      AND pr.game_id IN (%s)
                %s
                    UNION ALL
                    SELECT
                        tsg.domain_id,
                        gd.domain_code,
                        COALESCE(ts.started_at, ts.created_at)::date AS measured_date,
                        COALESCE(ts.started_at, ts.created_at) AS measured_at,
                        CASE
                            WHEN pr.is_correct = 1 THEN 1.0
                            ELSE 0.0
                        END AS score
                    FROM public.training_session_problem_results pr
                    INNER JOIN public.training_session_games tsg
                        ON tsg.session_game_id = pr.session_game_id
                    INNER JOIN public.training_sessions ts
                        ON ts.training_session_id = pr.training_session_id
                    LEFT JOIN public.game_domains gd
                        ON gd.domain_id = tsg.domain_id
                    WHERE ts.child_id = :childId
                      AND pr.game_id IN (%s)
                %s
                )
                """.formatted(
                GENERATED_GAME_IDS,
                generatedDateFilter,
                DIRECT_RESULT_GAME_IDS,
                directDateFilter
        );
    }

    private MapSqlParameterSource dateParams(long childId, LocalDate fromDate, LocalDate toDate) {
        MapSqlParameterSource params = new MapSqlParameterSource("childId", childId);
        if (fromDate != null) {
            params.addValue("fromDateTime", fromDate.atStartOfDay());
        }
        if (toDate != null) {
            params.addValue("toDateTime", toDate.plusDays(1).atStartOfDay());
        }
        return params;
    }

    private void appendDateFilter(StringBuilder sql, String column, LocalDate fromDate, LocalDate toDate) {
        if (fromDate != null) {
            sql.append(" AND ").append(column).append(" >= :fromDateTime\n");
        }
        if (toDate != null) {
            sql.append(" AND ").append(column).append(" < :toDateTime\n");
        }
    }

    private Double nullableDouble(ResultSet rs, String column) throws SQLException {
        double value = rs.getDouble(column);
        return rs.wasNull() ? null : value;
    }

    private LocalDateTime localDateTime(ResultSet rs, String column) throws SQLException {
        Timestamp timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    public record FocusAverage(
            Double score,
            LocalDateTime measuredAt
    ) {
    }

    public record ChildRecord(
            Long childId,
            String name
    ) {
    }

    public record DomainAverage(
            Long domainId,
            String domainCode,
            Double score,
            LocalDateTime measuredAt
    ) {
    }

}
