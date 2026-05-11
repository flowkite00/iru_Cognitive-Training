package com.ssafy.s201.lru.counselor.infrastructure;

import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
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
public class CounselorAssistantRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public CounselorAssistantRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Optional<ChildRecord> findChildById(long childId, long counselorId) {
        String sql = """
                SELECT child_id, counselor_id, name, age
                FROM public.children
                WHERE child_id = :childId
                  AND counselor_id = :counselorId
                """;

        List<ChildRecord> children = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("counselorId", counselorId),
                (rs, rowNum) -> toChildRecord(rs)
        );
        return children.stream().findFirst();
    }

    public Optional<ChildRecord> findChildByName(String childName, long counselorId) {
        String sql = """
                SELECT child_id, counselor_id, name, age
                FROM public.children
                WHERE counselor_id = :counselorId
                  AND lower(name) = lower(:childName)
                ORDER BY child_id ASC
                LIMIT 1
                """;

        List<ChildRecord> children = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childName", childName)
                        .addValue("counselorId", counselorId),
                (rs, rowNum) -> toChildRecord(rs)
        );
        return children.stream().findFirst();
    }

    public List<SessionRecord> findCompletedSessionsOnDate(long childId, LocalDate date) {
        String sql = """
                SELECT
                    ts.training_session_id,
                    ts.child_id,
                    c.name AS child_name,
                    c.age AS child_age,
                    COALESCE(ts.ended_at, ts.started_at, ts.created_at) AS measured_at,
                    ts.status
                FROM public.training_sessions ts
                LEFT JOIN public.children c
                    ON c.child_id = ts.child_id
                WHERE ts.child_id = :childId
                  AND (ts.status = 'COMPLETED' OR ts.is_completed = 1)
                  AND COALESCE(ts.ended_at, ts.started_at, ts.created_at) >= :startAt
                  AND COALESCE(ts.ended_at, ts.started_at, ts.created_at) < :endAt
                ORDER BY COALESCE(ts.ended_at, ts.started_at, ts.created_at) DESC,
                         ts.training_session_id DESC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("startAt", date.atStartOfDay())
                        .addValue("endAt", date.plusDays(1).atStartOfDay()),
                (rs, rowNum) -> toSessionRecord(rs)
        );
    }

    public List<SessionRecord> findRecentCompletedSessions(long childId, int limit) {
        String sql = """
                SELECT
                    ts.training_session_id,
                    ts.child_id,
                    c.name AS child_name,
                    c.age AS child_age,
                    COALESCE(ts.ended_at, ts.started_at, ts.created_at) AS measured_at,
                    ts.status
                FROM public.training_sessions ts
                LEFT JOIN public.children c
                    ON c.child_id = ts.child_id
                WHERE ts.child_id = :childId
                  AND (ts.status = 'COMPLETED' OR ts.is_completed = 1)
                ORDER BY COALESCE(ts.ended_at, ts.started_at, ts.created_at) DESC,
                         ts.training_session_id DESC
                LIMIT :limit
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("limit", limit),
                (rs, rowNum) -> toSessionRecord(rs)
        );
    }

    private ChildRecord toChildRecord(ResultSet rs) throws SQLException {
        return new ChildRecord(
                rs.getLong("child_id"),
                rs.getLong("counselor_id"),
                rs.getString("name"),
                nullableInteger(rs, "age")
        );
    }

    private SessionRecord toSessionRecord(ResultSet rs) throws SQLException {
        return new SessionRecord(
                rs.getLong("training_session_id"),
                rs.getLong("child_id"),
                rs.getString("child_name"),
                nullableInteger(rs, "child_age"),
                localDateTime(rs, "measured_at"),
                rs.getString("status")
        );
    }

    private Integer nullableInteger(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }

    private LocalDateTime localDateTime(ResultSet rs, String column) throws SQLException {
        Timestamp timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    public record ChildRecord(
            Long childId,
            Long counselorId,
            String name,
            Integer age
    ) {
    }
}
