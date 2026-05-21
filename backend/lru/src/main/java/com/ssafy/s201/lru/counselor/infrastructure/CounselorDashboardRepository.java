package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameDifficultyBoundaryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameStatisticsRoundResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionCalendarItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionHistoryAssignmentItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionHistoryItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionProblemGraphPointResponse;

@Repository
public class CounselorDashboardRepository {

    private static final String GENERATED_GAME_IDS = "1, 2, 4, 5, 6";
    private static final String DIRECT_RESULT_GAME_IDS = "3, 7, 8, 9, 10, 11, 12";

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public CounselorDashboardRepository(
            NamedParameterJdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public Optional<ChildRecord> findChild(long childId) {
        return findChild(childId, null);
    }

    public Optional<ChildRecord> findChild(long childId, Long counselorId) {
        String sql = """
                SELECT child_id, name
                FROM public.children
                WHERE child_id = :childId
                """;
        MapSqlParameterSource params = new MapSqlParameterSource("childId", childId);
        if (counselorId != null) {
            sql += " AND counselor_id = :counselorId\n";
            params.addValue("counselorId", counselorId);
        }

        List<ChildRecord> children = jdbcTemplate.query(
                sql,
                params,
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

    public List<TrainingSessionCalendarItemResponse> findCalendarItems(
            long childId,
            LocalDate monthStart,
            LocalDate nextMonthStart
    ) {
        String sql = """
                WITH session_items AS (
                    SELECT
                        CASE
                            WHEN UPPER(COALESCE(a.execution_mode, '')) = 'HOME' AND UPPER(s.status) = 'COMPLETED'
                                THEN 'HOME_COMPLETED'
                            WHEN UPPER(COALESCE(a.execution_mode, '')) = 'HOME'
                                AND a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                AND UPPER(COALESCE(a.status, s.status, '')) = 'PROGRESSING'
                                THEN 'HOME_EXPIRED'
                            WHEN UPPER(COALESCE(a.execution_mode, '')) = 'HOME'
                                THEN 'HOME_PROGRESSING'
                            WHEN UPPER(s.status) = 'COMPLETED'
                                THEN 'CENTER_COMPLETED'
                            WHEN a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                AND UPPER(COALESCE(a.status, s.status, '')) = 'PROGRESSING'
                                THEN 'CENTER_EXPIRED'
                            ELSE 'CENTER_PROGRESSING'
                        END AS calendar_status,
                        a.training_assignment_id,
                        s.training_session_id,
                        a.execution_mode,
                        s.status AS session_status,
                        a.status AS assignment_status,
                        a.due_at,
                        s.started_at,
                        s.ended_at,
                        s.created_at,
                        CASE
                            WHEN UPPER(s.status) = 'COMPLETED'
                                THEN COALESCE(s.ended_at, s.started_at, s.created_at)
                            WHEN a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                AND UPPER(COALESCE(a.status, s.status, '')) = 'PROGRESSING'
                                THEN a.due_at
                            ELSE COALESCE(s.started_at, s.created_at)
                        END AS display_at
                    FROM public.training_sessions s
                    LEFT JOIN public.training_assignments a
                        ON a.training_assignment_id = s.training_assignment_id
                    WHERE s.child_id = :childId
                ),
                assignment_items AS (
                    SELECT
                        CASE
                            WHEN a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                AND UPPER(COALESCE(a.execution_mode, '')) = 'HOME'
                                THEN 'HOME_EXPIRED'
                            WHEN a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                THEN 'CENTER_EXPIRED'
                            WHEN UPPER(COALESCE(a.execution_mode, '')) = 'HOME'
                                THEN 'HOME_ASSIGNED'
                            ELSE 'CENTER_ASSIGNED'
                        END AS calendar_status,
                        a.training_assignment_id,
                        NULL::integer AS training_session_id,
                        a.execution_mode,
                        NULL::varchar AS session_status,
                        a.status AS assignment_status,
                        a.due_at,
                        NULL::timestamp AS started_at,
                        NULL::timestamp AS ended_at,
                        a.created_at,
                        COALESCE(a.due_at, a.created_at) AS display_at
                    FROM public.training_assignments a
                    LEFT JOIN public.training_sessions s
                        ON s.training_assignment_id = a.training_assignment_id
                    WHERE a.child_id = :childId
                      AND s.training_session_id IS NULL
                      AND COALESCE(a.due_at, a.created_at) >= :monthStart
                      AND COALESCE(a.due_at, a.created_at) < :nextMonthStart
                )
                SELECT *
                FROM (
                    SELECT *
                    FROM session_items
                    UNION ALL
                    SELECT *
                    FROM assignment_items
                ) calendar_items
                WHERE display_at >= :monthStart
                  AND display_at < :nextMonthStart
                ORDER BY display_at ASC, training_assignment_id ASC, training_session_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("monthStart", monthStart.atStartOfDay())
                        .addValue("nextMonthStart", nextMonthStart.atStartOfDay()),
                (rs, rowNum) -> new TrainingSessionCalendarItemResponse(
                        rs.getString("calendar_status"),
                        nullableLong(rs, "training_assignment_id"),
                        nullableLong(rs, "training_session_id"),
                        rs.getString("execution_mode"),
                        rs.getString("session_status"),
                        rs.getString("assignment_status"),
                        localDateTime(rs, "due_at"),
                        localDateTime(rs, "started_at"),
                        localDateTime(rs, "ended_at"),
                        localDateTime(rs, "created_at")
                )
        );
    }

    public long countTrainingSessionHistoryItems(long childId) {
        String sql = trainingSessionHistoryCte() + """
                SELECT COUNT(*)
                FROM history_items
                """;

        Long total = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("childId", childId),
                Long.class
        );
        return total == null ? 0L : total;
    }

    public List<TrainingSessionHistoryItemResponse> findTrainingSessionHistoryItems(
            long childId,
            int page,
            int size
    ) {
        String sql = trainingSessionHistoryCte() + """
                SELECT *
                FROM history_items
                ORDER BY display_at DESC, training_assignment_id DESC NULLS LAST, training_session_id DESC NULLS LAST
                LIMIT :limit OFFSET :offset
                """;

        List<TrainingSessionHistoryRow> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("limit", size)
                        .addValue("offset", page * size),
                (rs, rowNum) -> new TrainingSessionHistoryRow(
                        rs.getString("calendar_status"),
                        nullableLong(rs, "training_assignment_id"),
                        nullableLong(rs, "training_session_id"),
                        rs.getString("execution_mode"),
                        rs.getString("session_status"),
                        rs.getString("assignment_status"),
                        localDateTime(rs, "due_at"),
                        localDateTime(rs, "started_at"),
                        localDateTime(rs, "ended_at"),
                        localDateTime(rs, "created_at")
                )
        );
        if (rows.isEmpty()) {
            return List.of();
        }

        Map<Long, List<TrainingSessionHistoryAssignmentItemResponse>> itemMap = findHistoryAssignmentItems(
                rows.stream()
                        .map(TrainingSessionHistoryRow::trainingAssignmentId)
                        .filter(assignmentId -> assignmentId != null)
                        .distinct()
                        .toList()
        );

        return rows.stream()
                .map(row -> new TrainingSessionHistoryItemResponse(
                        row.calendarStatus(),
                        row.trainingAssignmentId(),
                        row.trainingSessionId(),
                        row.executionMode(),
                        row.sessionStatus(),
                        row.assignmentStatus(),
                        row.dueAt(),
                        row.startedAt(),
                        row.endedAt(),
                        row.createdAt(),
                        row.trainingAssignmentId() == null
                                ? List.of()
                                : itemMap.getOrDefault(row.trainingAssignmentId(), List.of())
                ))
                .toList();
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

    public List<DomainGameStatisticsRoundResponse> findDomainGameStatisticsRounds(
            long childId,
            long domainId
    ) {
        String sql = """
                SELECT
                    round_no,
                    training_session_id,
                    NULL::integer AS session_game_id,
                    session_ended_at AS measured_at,
                    accuracy_percent,
                    avg_focus_score,
                    avg_reaction_ms,
                    difficulty_label,
                    fast_200ms_count,
                    away_count,
                    focus_lapse_count
                FROM public.v_front_child_round_domain_stats
                WHERE child_id = :childId
                  AND domain_id = :domainId
                ORDER BY round_no ASC, training_session_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("domainId", domainId),
                (rs, rowNum) -> new DomainGameStatisticsRoundResponse(
                        rs.getInt("round_no"),
                        rs.getLong("training_session_id"),
                        nullableLong(rs, "session_game_id"),
                        localDateTime(rs, "measured_at"),
                        nullableDouble(rs, "accuracy_percent"),
                        nullableDouble(rs, "avg_focus_score"),
                        nullableDouble(rs, "avg_reaction_ms"),
                        rs.getString("difficulty_label"),
                        nullableInteger(rs, "fast_200ms_count"),
                        nullableInteger(rs, "away_count"),
                        nullableInteger(rs, "focus_lapse_count")
                )
        );
    }

    public List<DomainGameStatisticsRoundResponse> findGameStatisticsRounds(
            long childId,
            long domainId,
            long gameId
    ) {
        String sql = """
                SELECT
                    round_no,
                    training_session_id,
                    session_game_id,
                    game_ended_at AS measured_at,
                    accuracy_percent,
                    avg_focus_score,
                    avg_reaction_ms,
                    difficulty_label,
                    fast_200ms_count,
                    away_count,
                    focus_lapse_count
                FROM public.v_front_child_round_game_stats
                WHERE child_id = :childId
                  AND domain_id = :domainId
                  AND game_id = :gameId
                ORDER BY round_no ASC, training_session_id ASC, session_game_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("domainId", domainId)
                        .addValue("gameId", gameId),
                (rs, rowNum) -> new DomainGameStatisticsRoundResponse(
                        rs.getInt("round_no"),
                        rs.getLong("training_session_id"),
                        nullableLong(rs, "session_game_id"),
                        localDateTime(rs, "measured_at"),
                        nullableDouble(rs, "accuracy_percent"),
                        nullableDouble(rs, "avg_focus_score"),
                        nullableDouble(rs, "avg_reaction_ms"),
                        rs.getString("difficulty_label"),
                        nullableInteger(rs, "fast_200ms_count"),
                        nullableInteger(rs, "away_count"),
                        nullableInteger(rs, "focus_lapse_count")
                )
        );
    }

    public List<DomainGameDifficultyBoundaryResponse> findDifficultyBoundaries(
            long childId,
            long domainId,
            Long gameId
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT
                    difficulty_level,
                    started_round_no,
                    started_training_session_id,
                    started_at
                FROM public.v_front_child_difficulty_boundaries
                WHERE child_id = :childId
                  AND domain_id = :domainId
                """);
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("domainId", domainId);
        if (gameId == null) {
            sql.append(" AND game_id IS NULL\n");
        } else {
            sql.append(" AND game_id = :gameId\n");
            params.addValue("gameId", gameId);
        }
        sql.append(" ORDER BY difficulty_level ASC\n");

        return jdbcTemplate.query(
                sql.toString(),
                params,
                (rs, rowNum) -> {
                    Integer difficultyLevel = nullableInteger(rs, "difficulty_level");
                    return new DomainGameDifficultyBoundaryResponse(
                            difficultyLevel,
                            nullableInteger(rs, "started_round_no"),
                            difficultyLevel == null ? null : difficultyLevel + "단계 시작",
                            nullableLong(rs, "started_training_session_id"),
                            localDateTime(rs, "started_at")
                    );
                }
        );
    }

    public Optional<TrainingSessionHeader> findTrainingSessionHeader(long trainingSessionId) {
        return findTrainingSessionHeader(trainingSessionId, null);
    }

    public Optional<TrainingSessionHeader> findTrainingSessionHeader(long trainingSessionId, Long counselorId) {
        String sql = """
                SELECT
                    ts.training_session_id,
                    ts.started_at,
                    ts.ended_at
                FROM public.training_sessions ts
                INNER JOIN public.children c
                    ON c.child_id = ts.child_id
                WHERE ts.training_session_id = :trainingSessionId
                """;
        MapSqlParameterSource params = new MapSqlParameterSource("trainingSessionId", trainingSessionId);
        if (counselorId != null) {
            sql += " AND c.counselor_id = :counselorId\n";
            params.addValue("counselorId", counselorId);
        }

        List<TrainingSessionHeader> sessions = jdbcTemplate.query(
                sql,
                params,
                (rs, rowNum) -> new TrainingSessionHeader(
                        rs.getLong("training_session_id"),
                        localDateTime(rs, "started_at"),
                        localDateTime(rs, "ended_at")
                )
        );
        return sessions.stream().findFirst();
    }

    public List<SessionGameHeader> findSessionGames(long trainingSessionId, long domainId, Long gameId) {
        StringBuilder sql = new StringBuilder("""
                SELECT
                    tsg.session_game_id,
                    tsg.domain_id,
                    tsg.game_id,
                    g.name_ko AS game_name
                FROM public.training_session_games tsg
                INNER JOIN public.games g
                    ON g.game_id = tsg.game_id
                WHERE tsg.training_session_id = :trainingSessionId
                  AND tsg.domain_id = :domainId
                """);
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("trainingSessionId", trainingSessionId)
                .addValue("domainId", domainId);
        if (gameId != null) {
            sql.append(" AND tsg.game_id = :gameId\n");
            params.addValue("gameId", gameId);
        }
        sql.append(" ORDER BY tsg.game_order ASC, tsg.session_game_id ASC\n");

        return jdbcTemplate.query(sql.toString(), params, (rs, rowNum) -> new SessionGameHeader(
                rs.getLong("session_game_id"),
                rs.getLong("domain_id"),
                rs.getLong("game_id"),
                rs.getString("game_name")
        ));
    }

    public List<TrainingSessionProblemGraphPointResponse> findProblemGraphPoints(long sessionGameId, int mode) {
        String sql = """
                WITH target_items AS (
                    SELECT
                        pr.problem_result_id,
                        pr.problem_id,
                        pr.order_no,
                        pr.started_at,
                        pr.submitted_at,
                        pr.duration_ms,
                        (pr.is_correct = 1) AS is_correct,
                        pr.presented_payload::text AS presented_payload,
                        pr.result_payload::text AS result_payload
                    FROM public.training_session_problem_results pr
                    WHERE pr.session_game_id = :sessionGameId
                      AND pr.game_id IN (%s)
                      AND pr.started_at IS NOT NULL
                      AND pr.submitted_at IS NOT NULL
                    UNION ALL
                    SELECT
                        pr.problem_result_id,
                        pr.problem_id,
                        pr.order_no,
                        pr.started_at,
                        pr.submitted_at,
                        pr.duration_ms,
                        (pr.is_correct = 1) AS is_correct,
                        pr.presented_payload::text AS presented_payload,
                        pr.result_payload::text AS result_payload
                    FROM public.training_session_problem_results pr
                    WHERE pr.session_game_id = :sessionGameId
                      AND pr.game_id IN (%s)
                      AND jsonb_typeof(pr.result_payload -> 'trials') IS DISTINCT FROM 'array'
                      AND pr.started_at IS NOT NULL
                      AND pr.submitted_at IS NOT NULL
                    UNION ALL
                    SELECT
                        pr.problem_result_id,
                        pr.problem_id,
                        COALESCE((trial.value ->> 'orderNo')::int, pr.order_no) AS order_no,
                        CAST(NULLIF(trial.value ->> 'orderStartedAt', '') AS timestamp) AS started_at,
                        CAST(NULLIF(trial.value ->> 'orderSubmittedAt', '') AS timestamp) AS submitted_at,
                        NULLIF(trial.value ->> 'durationMs', '')::int AS duration_ms,
                        CASE
                            WHEN LOWER(NULLIF(trial.value ->> 'isCorrect', '')) IN ('true', 't', '1', 'yes', 'y')
                                THEN true
                            WHEN LOWER(NULLIF(trial.value ->> 'isCorrect', '')) IN ('false', 'f', '0', 'no', 'n')
                                THEN false
                            ELSE NULL
                        END AS is_correct,
                        (trial.value -> 'presentedPayload')::text AS presented_payload,
                        (trial.value -> 'resultPayload')::text AS result_payload
                    FROM public.training_session_problem_results pr
                    CROSS JOIN LATERAL jsonb_array_elements(
                        CASE
                            WHEN jsonb_typeof(pr.result_payload -> 'trials') = 'array'
                                THEN pr.result_payload -> 'trials'
                            ELSE '[]'::jsonb
                        END
                    ) AS trial(value)
                    WHERE pr.session_game_id = :sessionGameId
                      AND pr.game_id IN (%s)
                      AND pr.result_type <> 'SPLIT_SOURCE'
                      AND NULLIF(trial.value ->> 'orderStartedAt', '') IS NOT NULL
                      AND NULLIF(trial.value ->> 'orderSubmittedAt', '') IS NOT NULL
                ),
                scored_items AS (
                    SELECT
                        item.problem_result_id,
                        item.problem_id,
                        item.order_no,
                        item.started_at,
                        item.submitted_at,
                        item.duration_ms,
                        item.is_correct,
                        item.presented_payload,
                        item.result_payload,
                        AVG(w.engagement_score) AS attention_score,
                        COUNT(w.window_started_at)::int AS overlap_window_count
                    FROM target_items item
                    LEFT JOIN public.training_session_attention_windows w
                        ON w.session_game_id = :sessionGameId
                       AND w.window_started_at < item.submitted_at
                       AND w.window_ended_at > item.started_at
                    GROUP BY
                        item.problem_result_id,
                        item.problem_id,
                        item.order_no,
                        item.started_at,
                        item.submitted_at,
                        item.duration_ms,
                        item.is_correct,
                        item.presented_payload,
                        item.result_payload
                )
                SELECT
                    problem_result_id,
                    problem_id,
                    order_no,
                    started_at,
                    submitted_at,
                    (EXTRACT(EPOCH FROM (submitted_at - started_at)) * 1000)::int AS duration_ms,
                    is_correct,
                    CASE
                        WHEN :mode = 2 THEN (EXTRACT(EPOCH FROM (submitted_at - started_at)) * 1000)::double precision
                        ELSE attention_score
                    END AS score,
                    overlap_window_count,
                    presented_payload,
                    result_payload
                FROM scored_items
                ORDER BY started_at ASC, order_no ASC, problem_result_id ASC
                """.formatted(DIRECT_RESULT_GAME_IDS, GENERATED_GAME_IDS, GENERATED_GAME_IDS);

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("sessionGameId", sessionGameId)
                        .addValue("mode", mode),
                (rs, rowNum) -> new TrainingSessionProblemGraphPointResponse(
                        rs.getLong("problem_result_id"),
                        nullableLong(rs, "problem_id"),
                        nullableInteger(rs, "order_no"),
                        localDateTime(rs, "started_at"),
                        localDateTime(rs, "submitted_at"),
                        nullableInteger(rs, "duration_ms"),
                        nullableBoolean(rs, "is_correct"),
                        nullableDouble(rs, "score"),
                        nullableInteger(rs, "overlap_window_count"),
                        readPayload(rs.getString("presented_payload")),
                        readPayload(rs.getString("result_payload"))
                )
        );
    }

    public List<ProblemResultRow> findProblemResultRows(
            long trainingSessionId,
            Long domainId,
            Long gameId
    ) {
        StringBuilder sql = new StringBuilder("""
                WITH session_games AS (
                    SELECT
                        tsg.session_game_id,
                        tsg.domain_id,
                        tsg.game_id,
                        gd.name_ko AS domain_name,
                        g.name_ko AS game_name
                    FROM public.training_session_games tsg
                    LEFT JOIN public.game_domains gd
                        ON gd.domain_id = tsg.domain_id
                    LEFT JOIN public.games g
                        ON g.game_id = tsg.game_id
                    WHERE tsg.training_session_id = :trainingSessionId
                """);

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("trainingSessionId", trainingSessionId);
        if (domainId != null) {
            sql.append("      AND tsg.domain_id = :domainId\n");
            params.addValue("domainId", domainId);
        }
        if (gameId != null) {
            sql.append("      AND tsg.game_id = :gameId\n");
            params.addValue("gameId", gameId);
        }

        sql.append("""
                ),
                target_items AS (
                    SELECT
                        sg.session_game_id,
                        sg.domain_id,
                        sg.game_id,
                        sg.domain_name,
                        sg.game_name,
                        pr.problem_result_id,
                        pr.problem_id,
                        pr.order_no,
                        pr.started_at,
                        pr.submitted_at,
                        COALESCE(pr.duration_ms, (EXTRACT(EPOCH FROM (pr.submitted_at - pr.started_at)) * 1000)::int) AS duration_ms,
                        (pr.is_correct = 1) AS is_correct,
                        pr.selected_answer,
                        pr.presented_payload AS presented_payload,
                        pr.result_payload AS result_payload
                    FROM public.training_session_problem_results pr
                    INNER JOIN session_games sg
                        ON sg.session_game_id = pr.session_game_id
                    WHERE pr.game_id IN (%s)
                      AND pr.started_at IS NOT NULL
                      AND pr.submitted_at IS NOT NULL
                    UNION ALL
                    SELECT
                        sg.session_game_id,
                        sg.domain_id,
                        sg.game_id,
                        sg.domain_name,
                        sg.game_name,
                        pr.problem_result_id,
                        pr.problem_id,
                        pr.order_no,
                        pr.started_at,
                        pr.submitted_at,
                        COALESCE(pr.duration_ms, (EXTRACT(EPOCH FROM (pr.submitted_at - pr.started_at)) * 1000)::int) AS duration_ms,
                        (pr.is_correct = 1) AS is_correct,
                        pr.selected_answer,
                        pr.presented_payload AS presented_payload,
                        pr.result_payload AS result_payload
                    FROM public.training_session_problem_results pr
                    INNER JOIN session_games sg
                        ON sg.session_game_id = pr.session_game_id
                    WHERE pr.game_id IN (%s)
                      AND jsonb_typeof(pr.result_payload -> 'trials') IS DISTINCT FROM 'array'
                      AND pr.started_at IS NOT NULL
                      AND pr.submitted_at IS NOT NULL
                    UNION ALL
                    SELECT
                        sg.session_game_id,
                        sg.domain_id,
                        sg.game_id,
                        sg.domain_name,
                        sg.game_name,
                        pr.problem_result_id,
                        pr.problem_id,
                        COALESCE((trial.value ->> 'orderNo')::int, pr.order_no) AS order_no,
                        CAST(NULLIF(trial.value ->> 'orderStartedAt', '') AS timestamp) AS started_at,
                        CAST(NULLIF(trial.value ->> 'orderSubmittedAt', '') AS timestamp) AS submitted_at,
                        NULLIF(trial.value ->> 'durationMs', '')::int AS duration_ms,
                        CASE
                            WHEN LOWER(NULLIF(trial.value ->> 'isCorrect', '')) IN ('true', 't', '1', 'yes', 'y')
                                THEN true
                            WHEN LOWER(NULLIF(trial.value ->> 'isCorrect', '')) IN ('false', 'f', '0', 'no', 'n')
                                THEN false
                            ELSE NULL
                        END AS is_correct,
                        trial.value ->> 'selectedAnswer' AS selected_answer,
                        trial.value -> 'presentedPayload' AS presented_payload,
                        trial.value -> 'resultPayload' AS result_payload
                    FROM public.training_session_problem_results pr
                    INNER JOIN session_games sg
                        ON sg.session_game_id = pr.session_game_id
                    CROSS JOIN LATERAL jsonb_array_elements(
                        CASE
                            WHEN jsonb_typeof(pr.result_payload -> 'trials') = 'array'
                                THEN pr.result_payload -> 'trials'
                            ELSE '[]'::jsonb
                        END
                    ) AS trial(value)
                    WHERE pr.game_id IN (%s)
                      AND pr.result_type <> 'SPLIT_SOURCE'
                      AND NULLIF(trial.value ->> 'orderStartedAt', '') IS NOT NULL
                      AND NULLIF(trial.value ->> 'orderSubmittedAt', '') IS NOT NULL
                ),
                scored_items AS (
                    SELECT
                        item.session_game_id,
                        item.domain_id,
                        item.game_id,
                        item.domain_name,
                        item.game_name,
                        item.problem_result_id,
                        item.problem_id,
                        item.order_no,
                        item.started_at,
                        item.submitted_at,
                        item.duration_ms,
                        item.is_correct,
                        item.selected_answer,
                        item.presented_payload,
                        item.result_payload,
                        AVG(w.engagement_score) AS attention_score
                    FROM target_items item
                    LEFT JOIN public.training_session_attention_windows w
                        ON w.session_game_id = item.session_game_id
                       AND w.window_started_at < item.submitted_at
                       AND w.window_ended_at > item.started_at
                    GROUP BY
                        item.session_game_id,
                        item.domain_id,
                        item.game_id,
                        item.domain_name,
                        item.game_name,
                        item.problem_result_id,
                        item.problem_id,
                        item.order_no,
                        item.started_at,
                        item.submitted_at,
                        item.duration_ms,
                        item.is_correct,
                        item.selected_answer,
                        item.presented_payload,
                        item.result_payload
                )
                SELECT
                    item.order_no,
                    item.domain_id,
                    item.game_name,
                    COALESCE(
                        NULLIF(BTRIM(p.question_text), ''),
                        NULLIF(BTRIM(p.stem_text), ''),
                        NULLIF(BTRIM(p.title), '')
                    ) AS problem_text,
                    problem_assets.problem_assets_json::text AS problem_assets_json,
                    choices.choices_text,
                    choice_assets.choice_assets_json::text AS choice_assets_json,
                    COALESCE(
                        selected_choice.choice_no::text,
                        (
                            SELECT STRING_AGG((slot.value::int + 1)::text, ', ' ORDER BY slot.ordinality)
                            FROM jsonb_array_elements_text(
                                CASE
                                    WHEN jsonb_typeof(item.result_payload -> 'selectedSlotIndices') = 'array'
                                        THEN item.result_payload -> 'selectedSlotIndices'
                                    ELSE '[]'::jsonb
                                END
                            ) WITH ORDINALITY AS slot(value, ordinality)
                            WHERE slot.value ~ '^-?[0-9]+$'
                        ),
                        item.selected_answer,
                        item.result_payload ->> 'selectedAnswer'
                    ) AS selected_answer,
                    COALESCE(
                        choices.correct_answer,
                        item.result_payload ->> 'correctAnswer',
                        item.result_payload ->> 'correct_answer',
                        item.result_payload ->> 'answer',
                        item.result_payload ->> 'answerText',
                        item.result_payload ->> 'answerChoice',
                        item.result_payload ->> 'answerSentence',
                        item.result_payload ->> 'answerAssetId',
                        item.result_payload ->> 'answerSequence',
                        item.result_payload ->> 'targetAnswer',
                        (
                            SELECT STRING_AGG((slot.value::int + 1)::text, ', ' ORDER BY slot.ordinality)
                            FROM jsonb_array_elements_text(
                                CASE
                                    WHEN jsonb_typeof(item.result_payload -> 'targetSlotIndices') = 'array'
                                        THEN item.result_payload -> 'targetSlotIndices'
                                    ELSE '[]'::jsonb
                                END
                            ) WITH ORDINALITY AS slot(value, ordinality)
                            WHERE slot.value ~ '^-?[0-9]+$'
                        ),
                        item.presented_payload ->> 'correctAnswer',
                        item.presented_payload ->> 'correct_answer',
                        item.presented_payload ->> 'answer',
                        item.presented_payload ->> 'answerText',
                        item.presented_payload ->> 'answerChoice',
                        item.presented_payload ->> 'answerSentence',
                        item.presented_payload ->> 'answerAssetId',
                        item.presented_payload ->> 'answerSequence',
                        item.presented_payload ->> 'targetAnswer',
                        (
                            SELECT STRING_AGG((slot.value::int + 1)::text, ', ' ORDER BY slot.ordinality)
                            FROM jsonb_array_elements_text(
                                CASE
                                    WHEN jsonb_typeof(item.presented_payload -> 'targetSlotIndices') = 'array'
                                        THEN item.presented_payload -> 'targetSlotIndices'
                                    ELSE '[]'::jsonb
                                END
                            ) WITH ORDINALITY AS slot(value, ordinality)
                            WHERE slot.value ~ '^-?[0-9]+$'
                        ),
                        CASE
                            WHEN UPPER(NULLIF(item.result_payload ->> 'stimulusType', '')) = 'GO'
                                THEN 'TAP'
                            WHEN UPPER(NULLIF(item.result_payload ->> 'stimulusType', '')) IN ('NOGO', 'NO_GO', 'NO-GO')
                                THEN 'NONE'
                            ELSE NULL
                        END,
                        CASE
                            WHEN UPPER(NULLIF(item.presented_payload ->> 'stimulusType', '')) = 'GO'
                                THEN 'TAP'
                            WHEN UPPER(NULLIF(item.presented_payload ->> 'stimulusType', '')) IN ('NOGO', 'NO_GO', 'NO-GO')
                                THEN 'NONE'
                            ELSE NULL
                        END,
                        CASE
                            WHEN LOWER(NULLIF(item.result_payload ->> 'isTarget', '')) IN ('true', 't', '1', 'yes', 'y')
                                THEN 'TAP'
                            WHEN LOWER(NULLIF(item.result_payload ->> 'isTarget', '')) IN ('false', 'f', '0', 'no', 'n')
                                THEN 'NONE'
                            ELSE NULL
                        END,
                        CASE
                            WHEN LOWER(NULLIF(item.presented_payload ->> 'isTarget', '')) IN ('true', 't', '1', 'yes', 'y')
                                THEN 'TAP'
                            WHEN LOWER(NULLIF(item.presented_payload ->> 'isTarget', '')) IN ('false', 'f', '0', 'no', 'n')
                                THEN 'NONE'
                            ELSE NULL
                        END,
                        CASE
                            WHEN LOWER(NULLIF(item.result_payload ->> 'go', '')) IN ('true', 't', '1', 'yes', 'y')
                                THEN 'TAP'
                            WHEN LOWER(NULLIF(item.result_payload ->> 'go', '')) IN ('false', 'f', '0', 'no', 'n')
                                THEN 'NONE'
                            ELSE NULL
                        END,
                        CASE
                            WHEN LOWER(NULLIF(item.presented_payload ->> 'go', '')) IN ('true', 't', '1', 'yes', 'y')
                                THEN 'TAP'
                            WHEN LOWER(NULLIF(item.presented_payload ->> 'go', '')) IN ('false', 'f', '0', 'no', 'n')
                                THEN 'NONE'
                            ELSE NULL
                        END
                    ) AS correct_answer,
                    item.is_correct,
                    item.attention_score,
                    (EXTRACT(EPOCH FROM (item.submitted_at - item.started_at)) * 1000)::int AS reaction_ms,
                    CASE
                        WHEN item.game_id = 10 THEN jsonb_strip_nulls(jsonb_build_object(
                            'totalMoves', CASE
                                WHEN NULLIF(item.result_payload ->> 'totalMoves', '') ~ '^[0-9]+$'
                                    THEN (item.result_payload ->> 'totalMoves')::int
                                WHEN NULLIF(item.result_payload ->> 'moveCount', '') ~ '^[0-9]+$'
                                    THEN (item.result_payload ->> 'moveCount')::int
                                ELSE NULL
                            END,
                            'minMoves', CASE
                                WHEN NULLIF(item.result_payload ->> 'minMoves', '') ~ '^[0-9]+$'
                                    THEN (item.result_payload ->> 'minMoves')::int
                                WHEN NULLIF(item.presented_payload ->> 'minMoves', '') ~ '^[0-9]+$'
                                    THEN (item.presented_payload ->> 'minMoves')::int
                                WHEN NULLIF(item.presented_payload ->> 'min_moves', '') ~ '^[0-9]+$'
                                    THEN (item.presented_payload ->> 'min_moves')::int
                                ELSE NULL
                            END,
                            'invalidMoveCount', CASE
                                WHEN NULLIF(item.result_payload ->> 'invalidMoveCount', '') ~ '^[0-9]+$'
                                    THEN (item.result_payload ->> 'invalidMoveCount')::int
                                ELSE NULL
                            END,
                            'initialRtMs', CASE
                                WHEN NULLIF(item.result_payload ->> 'initialRtMs', '') ~ '^[0-9]+$'
                                    THEN (item.result_payload ->> 'initialRtMs')::int
                                ELSE NULL
                            END,
                            'elapsedTimeMs', CASE
                                WHEN NULLIF(item.result_payload ->> 'elapsedTimeMs', '') ~ '^[0-9]+$'
                                    THEN (item.result_payload ->> 'elapsedTimeMs')::int
                                ELSE NULL
                            END,
                            'isSuccess', CASE
                                WHEN LOWER(NULLIF(item.result_payload ->> 'isSuccess', '')) IN ('true', 't', '1', 'yes', 'y')
                                    THEN true
                                WHEN LOWER(NULLIF(item.result_payload ->> 'isSuccess', '')) IN ('false', 'f', '0', 'no', 'n')
                                    THEN false
                                ELSE NULL
                            END
                        ))::text
                        ELSE '{}'::jsonb::text
                    END AS metrics_json
                FROM scored_items item
                LEFT JOIN public.problems p
                    ON p.problem_id = item.problem_id
                LEFT JOIN LATERAL (
                    SELECT COALESCE(jsonb_agg(jsonb_build_object(
                        'problemAssetId', pa.problem_asset_id,
                        'assetId', pa.asset_id,
                        'assetType', a.asset_type,
                        'assetRole', pa.asset_role,
                        'bucketName', av.bucket_name,
                        'objectKey', av.object_key
                    ) ORDER BY pa.problem_asset_id ASC), '[]'::jsonb) AS problem_assets_json
                    FROM public.problem_assets pa
                    JOIN public.assets a
                        ON a.asset_id = pa.asset_id
                    LEFT JOIN public.asset_versions av
                        ON av.asset_version_id = a.current_version_id
                    WHERE pa.problem_id = item.problem_id
                      AND a.asset_type = 'IMAGE'
                ) problem_assets ON true
                LEFT JOIN LATERAL (
                    SELECT
                        STRING_AGG(
                            CONCAT(pc.choice_no, '. ', NULLIF(pc.choice_text, '')),
                            ' / ' ORDER BY pc.choice_no ASC, pc.choice_id ASC
                        ) AS choices_text,
                        STRING_AGG(
                            CONCAT(pc.choice_no, '. ', NULLIF(pc.choice_text, '')),
                            ' / ' ORDER BY pc.choice_no ASC, pc.choice_id ASC
                        ) FILTER (WHERE pc.is_correct = 1) AS correct_answer
                    FROM public.problem_choices pc
                    WHERE pc.problem_id = item.problem_id
                ) choices ON true
                LEFT JOIN LATERAL (
                    SELECT COALESCE(jsonb_agg(jsonb_build_object(
                        'choiceAssetId', ca.choice_asset_id,
                        'choiceId', ca.choice_id,
                        'choiceNo', pc.choice_no,
                        'assetId', ca.asset_id,
                        'assetType', a.asset_type,
                        'assetRole', ca.asset_role,
                        'bucketName', av.bucket_name,
                        'objectKey', av.object_key
                    ) ORDER BY pc.choice_no ASC, ca.choice_asset_id ASC), '[]'::jsonb) AS choice_assets_json
                    FROM public.problem_choices pc
                    JOIN public.choice_assets ca
                        ON ca.choice_id = pc.choice_id
                    JOIN public.assets a
                        ON a.asset_id = ca.asset_id
                    LEFT JOIN public.asset_versions av
                        ON av.asset_version_id = a.current_version_id
                    WHERE pc.problem_id = item.problem_id
                      AND a.asset_type = 'IMAGE'
                ) choice_assets ON true
                LEFT JOIN LATERAL (
                    SELECT pc.choice_no
                    FROM public.problem_choices pc
                    LEFT JOIN public.choice_assets ca
                        ON ca.choice_id = pc.choice_id
                    WHERE pc.problem_id = item.problem_id
                      AND (
                          pc.choice_id::text = item.selected_answer
                          OR pc.choice_no::text = item.selected_answer
                          OR pc.choice_text = item.selected_answer
                          OR ca.choice_asset_id::text = item.selected_answer
                          OR ca.asset_id::text = item.selected_answer
                      )
                    ORDER BY pc.choice_no ASC, pc.choice_id ASC
                    LIMIT 1
                ) selected_choice ON true
                ORDER BY item.started_at ASC, item.order_no ASC, item.problem_result_id ASC
                """.formatted(DIRECT_RESULT_GAME_IDS, GENERATED_GAME_IDS, GENERATED_GAME_IDS));

        return jdbcTemplate.query(sql.toString(), params, (rs, rowNum) -> new ProblemResultRow(
                nullableInteger(rs, "order_no"),
                nullableLong(rs, "domain_id"),
                rs.getString("game_name"),
                rs.getString("problem_text"),
                readPayload(rs.getString("problem_assets_json")),
                rs.getString("choices_text"),
                readPayload(rs.getString("choice_assets_json")),
                rs.getString("selected_answer"),
                rs.getString("correct_answer"),
                nullableBoolean(rs, "is_correct"),
                nullableDouble(rs, "attention_score"),
                nullableInteger(rs, "reaction_ms"),
                readPayload(rs.getString("metrics_json"))
        ));
    }

    private Map<Long, List<TrainingSessionHistoryAssignmentItemResponse>> findHistoryAssignmentItems(
            List<Long> assignmentIds
    ) {
        if (assignmentIds.isEmpty()) {
            return Collections.emptyMap();
        }

        String sql = """
                SELECT
                    i.training_assignment_id,
                    i.assignment_item_id,
                    i.domain_id,
                    i.game_id,
                    g.name_ko AS game_name,
                    i.difficulty_level_snapshot
                FROM public.training_assignment_items i
                LEFT JOIN public.games g
                    ON g.game_id = i.game_id
                WHERE i.training_assignment_id IN (:assignmentIds)
                ORDER BY
                    i.training_assignment_id ASC,
                    i.assignment_item_id ASC
                """;

        Map<Long, List<TrainingSessionHistoryAssignmentItemResponse>> result = new LinkedHashMap<>();
        jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("assignmentIds", assignmentIds),
                rs -> {
                    long assignmentId = rs.getLong("training_assignment_id");
                    result.computeIfAbsent(assignmentId, key -> new java.util.ArrayList<>())
                            .add(new TrainingSessionHistoryAssignmentItemResponse(
                                    rs.getLong("assignment_item_id"),
                                    rs.getLong("domain_id"),
                                    rs.getLong("game_id"),
                                    rs.getString("game_name"),
                                    nullableInteger(rs, "difficulty_level_snapshot")
                            ));
                }
        );
        return result;
    }

    private String trainingSessionHistoryCte() {
        return """
                WITH session_items AS (
                    SELECT
                        CASE
                            WHEN UPPER(COALESCE(a.execution_mode, '')) = 'HOME' AND UPPER(s.status) = 'COMPLETED'
                                THEN 'HOME_COMPLETED'
                            WHEN UPPER(COALESCE(a.execution_mode, '')) = 'HOME'
                                AND a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                AND UPPER(COALESCE(a.status, s.status, '')) = 'PROGRESSING'
                                THEN 'HOME_EXPIRED'
                            WHEN UPPER(COALESCE(a.execution_mode, '')) = 'HOME'
                                THEN 'HOME_PROGRESSING'
                            WHEN UPPER(s.status) = 'COMPLETED'
                                THEN 'CENTER_COMPLETED'
                            WHEN a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                AND UPPER(COALESCE(a.status, s.status, '')) = 'PROGRESSING'
                                THEN 'CENTER_EXPIRED'
                            ELSE 'CENTER_PROGRESSING'
                        END AS calendar_status,
                        a.training_assignment_id,
                        s.training_session_id,
                        a.execution_mode,
                        s.status AS session_status,
                        a.status AS assignment_status,
                        a.due_at,
                        s.started_at,
                        s.ended_at,
                        s.created_at,
                        CASE
                            WHEN UPPER(s.status) = 'COMPLETED'
                                THEN COALESCE(s.ended_at, s.started_at, s.created_at)
                            WHEN a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                AND UPPER(COALESCE(a.status, s.status, '')) = 'PROGRESSING'
                                THEN a.due_at
                            ELSE COALESCE(s.started_at, s.created_at)
                        END AS display_at
                    FROM public.training_sessions s
                    LEFT JOIN public.training_assignments a
                        ON a.training_assignment_id = s.training_assignment_id
                    WHERE s.child_id = :childId
                ),
                assignment_items AS (
                    SELECT
                        CASE
                            WHEN a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                AND UPPER(COALESCE(a.execution_mode, '')) = 'HOME'
                                THEN 'HOME_EXPIRED'
                            WHEN a.due_at IS NOT NULL
                                AND a.due_at < CURRENT_TIMESTAMP
                                THEN 'CENTER_EXPIRED'
                            WHEN UPPER(COALESCE(a.execution_mode, '')) = 'HOME'
                                THEN 'HOME_ASSIGNED'
                            ELSE 'CENTER_ASSIGNED'
                        END AS calendar_status,
                        a.training_assignment_id,
                        NULL::integer AS training_session_id,
                        a.execution_mode,
                        NULL::varchar AS session_status,
                        a.status AS assignment_status,
                        a.due_at,
                        NULL::timestamp AS started_at,
                        NULL::timestamp AS ended_at,
                        a.created_at,
                        COALESCE(a.due_at, a.created_at) AS display_at
                    FROM public.training_assignments a
                    LEFT JOIN public.training_sessions s
                        ON s.training_assignment_id = a.training_assignment_id
                    WHERE a.child_id = :childId
                      AND s.training_session_id IS NULL
                ),
                history_items AS (
                    SELECT *
                    FROM session_items
                    UNION ALL
                    SELECT *
                    FROM assignment_items
                )
                """;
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
                      AND (UPPER(ts.status) = 'COMPLETED' OR COALESCE(ts.is_completed, 0) = 1)
                      AND UPPER(tsg.status) = 'COMPLETED'
                      AND pr.game_id IN (%s)
                      AND pr.result_type <> 'SPLIT_SOURCE'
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
                      AND (UPPER(ts.status) = 'COMPLETED' OR COALESCE(ts.is_completed, 0) = 1)
                      AND UPPER(tsg.status) = 'COMPLETED'
                      AND pr.game_id IN (%s)
                      AND jsonb_typeof(pr.result_payload -> 'trials') IS DISTINCT FROM 'array'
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
                      AND (UPPER(ts.status) = 'COMPLETED' OR COALESCE(ts.is_completed, 0) = 1)
                      AND UPPER(tsg.status) = 'COMPLETED'
                      AND pr.game_id IN (%s)
                %s
                )
                """.formatted(
                GENERATED_GAME_IDS,
                generatedDateFilter,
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

    private Integer nullableInteger(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }

    private Boolean nullableBoolean(ResultSet rs, String column) throws SQLException {
        boolean value = rs.getBoolean(column);
        return rs.wasNull() ? null : value;
    }

    private Long nullableLong(ResultSet rs, String column) throws SQLException {
        long value = rs.getLong(column);
        return rs.wasNull() ? null : value;
    }

    private LocalDateTime localDateTime(ResultSet rs, String column) throws SQLException {
        Timestamp timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    private Object readPayload(String payload) {
        if (payload == null || payload.isBlank() || "null".equalsIgnoreCase(payload)) {
            return null;
        }
        try {
            return objectMapper.readValue(payload, Object.class);
        } catch (JsonProcessingException exception) {
            return payload;
        }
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

    public record TrainingSessionHeader(
            Long trainingSessionId,
            LocalDateTime startedAt,
            LocalDateTime endedAt
    ) {
    }

    public record SessionGameHeader(
            Long sessionGameId,
            Long domainId,
            Long gameId,
            String gameName
    ) {
    }

    public record ProblemResultRow(
            Integer orderNo,
            Long domainId,
            String gameName,
            String problemText,
            Object problemAssets,
            String choicesText,
            Object choiceAssets,
            String selectedAnswer,
            String correctAnswer,
            Boolean isCorrect,
            Double attentionScore,
            Integer reactionMs,
            Object metrics
    ) {
    }

    private record TrainingSessionHistoryRow(
            String calendarStatus,
            Long trainingAssignmentId,
            Long trainingSessionId,
            String executionMode,
            String sessionStatus,
            String assignmentStatus,
            LocalDateTime dueAt,
            LocalDateTime startedAt,
            LocalDateTime endedAt,
            LocalDateTime createdAt
    ) {
    }

}
