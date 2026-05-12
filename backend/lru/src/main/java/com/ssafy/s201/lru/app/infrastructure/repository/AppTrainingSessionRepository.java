package com.ssafy.s201.lru.app.infrastructure.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class AppTrainingSessionRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public AppTrainingSessionRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Optional<SerialChildRecord> findChildByPrimarySerialCode(String serialCode) {
        String sql = """
                SELECT child_id
                FROM public.children
                WHERE primary_serial_code = :serialCode
                """;

        List<SerialChildRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("serialCode", serialCode),
                (rs, rowNum) -> new SerialChildRecord(rs.getLong("child_id"), SerialType.PRIMARY)
        );
        return rows.stream().findFirst();
    }

    public Optional<TemporarySerialRecord> findTemporarySerial(String serialCode) {
        String sql = """
                SELECT
                    child_id,
                    status,
                    expires_at,
                    revoked_at
                FROM public.child_temp_serials
                WHERE temp_serial_code = :serialCode
                ORDER BY created_at DESC
                LIMIT 1
                """;

        List<TemporarySerialRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("serialCode", serialCode),
                (rs, rowNum) -> new TemporarySerialRecord(
                        rs.getLong("child_id"),
                        rs.getString("status"),
                        localDateTime(rs, "expires_at"),
                        localDateTime(rs, "revoked_at")
                )
        );
        return rows.stream().findFirst();
    }

    public Optional<TrainingAssignmentRecord> findActiveAssignment(long childId, String executionMode) {
        String sql = """
                SELECT
                    training_assignment_id,
                    child_id,
                    execution_mode,
                    status,
                    due_at,
                    created_at
                FROM public.training_assignments
                WHERE child_id = :childId
                  AND UPPER(execution_mode) = :executionMode
                  AND LOWER(status) = 'progressing'
                  AND (due_at IS NULL OR due_at >= now())
                ORDER BY due_at ASC NULLS LAST, created_at DESC, training_assignment_id DESC
                LIMIT 1
                """;

        List<TrainingAssignmentRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("executionMode", executionMode),
                (rs, rowNum) -> trainingAssignmentRecord(rs)
        );
        return rows.stream().findFirst();
    }

    public Optional<TrainingAssignmentRecord> findActiveAssignmentById(long childId, long assignmentId) {
        String sql = """
                SELECT
                    training_assignment_id,
                    child_id,
                    execution_mode,
                    status,
                    due_at,
                    created_at
                FROM public.training_assignments
                WHERE training_assignment_id = :assignmentId
                  AND child_id = :childId
                  AND LOWER(status) = 'progressing'
                  AND (due_at IS NULL OR due_at >= now())
                LIMIT 1
                """;

        List<TrainingAssignmentRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("assignmentId", assignmentId)
                        .addValue("childId", childId),
                (rs, rowNum) -> trainingAssignmentRecord(rs)
        );
        return rows.stream().findFirst();
    }

    public boolean hasExpiredAssignment(long childId, String executionMode) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.training_assignments
                    WHERE child_id = :childId
                      AND UPPER(execution_mode) = :executionMode
                      AND LOWER(status) = 'progressing'
                      AND due_at IS NOT NULL
                      AND due_at < now()
                )
                """;

        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("executionMode", executionMode),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public boolean hasActiveTrainingSession(long assignmentId) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.training_sessions
                    WHERE training_assignment_id = :assignmentId
                      AND UPPER(status) IN ('STARTED', 'PROGRESSING')
                )
                """;

        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("assignmentId", assignmentId),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public List<TrainingAssignmentItemRecord> findAssignmentItems(long assignmentId) {
        String sql = """
                SELECT
                    assignment_item_id,
                    training_assignment_id,
                    domain_id,
                    game_id,
                    difficulty_level_snapshot
                FROM public.training_assignment_items
                WHERE training_assignment_id = :assignmentId
                ORDER BY domain_id ASC, assignment_item_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("assignmentId", assignmentId),
                (rs, rowNum) -> new TrainingAssignmentItemRecord(
                        rs.getLong("assignment_item_id"),
                        rs.getLong("training_assignment_id"),
                        rs.getLong("domain_id"),
                        rs.getLong("game_id"),
                        nullableInteger(rs, "difficulty_level_snapshot")
                )
        );
    }

    public long insertStartedSession(long assignmentId, long childId) {
        String sql = """
                INSERT INTO public.training_sessions (
                    training_assignment_id,
                    child_id,
                    status,
                    started_at,
                    is_completed,
                    created_at
                )
                VALUES (
                    :assignmentId,
                    :childId,
                    :status,
                    now(),
                    :isCompleted,
                    now()
                )
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("assignmentId", assignmentId)
                .addValue("childId", childId)
                .addValue("status", "STARTED")
                .addValue("isCompleted", 0);

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, params, keyHolder, new String[]{"training_session_id"});
        if (keyHolder.getKey() == null) {
            throw new IllegalStateException("Failed to create training session");
        }
        return keyHolder.getKey().longValue();
    }

    public SessionGameRecord insertSessionGame(
            long trainingSessionId,
            TrainingAssignmentItemRecord item,
            int gameOrder
    ) {
        String sql = """
                INSERT INTO public.training_session_games (
                    training_session_id,
                    domain_id,
                    game_id,
                    game_order,
                    status,
                    tutorial_played,
                    created_at
                )
                VALUES (
                    :trainingSessionId,
                    :domainId,
                    :gameId,
                    :gameOrder,
                    :status,
                    :tutorialPlayed,
                    now()
                )
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("trainingSessionId", trainingSessionId)
                .addValue("domainId", item.domainId())
                .addValue("gameId", item.gameId())
                .addValue("gameOrder", gameOrder)
                .addValue("status", "READY")
                .addValue("tutorialPlayed", 0);

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, params, keyHolder, new String[]{"session_game_id"});
        if (keyHolder.getKey() == null) {
            throw new IllegalStateException("Failed to create session game");
        }
        return new SessionGameRecord(keyHolder.getKey().longValue(), item.domainId(), item.gameId(), gameOrder);
    }

    private TrainingAssignmentRecord trainingAssignmentRecord(ResultSet rs) throws SQLException {
        return new TrainingAssignmentRecord(
                rs.getLong("training_assignment_id"),
                rs.getLong("child_id"),
                rs.getString("execution_mode"),
                rs.getString("status"),
                localDateTime(rs, "due_at"),
                localDateTime(rs, "created_at")
        );
    }

    private LocalDateTime localDateTime(ResultSet rs, String column) throws SQLException {
        Timestamp timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    private Integer nullableInteger(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }

    public enum SerialType {
        PRIMARY,
        TEMPORARY
    }

    public record SerialChildRecord(
            Long childId,
            SerialType serialType
    ) {
    }

    public record TemporarySerialRecord(
            Long childId,
            String status,
            LocalDateTime expiresAt,
            LocalDateTime revokedAt
    ) {
        public boolean isActive(LocalDateTime now) {
            return "ACTIVE".equalsIgnoreCase(status)
                    && revokedAt == null
                    && expiresAt != null
                    && expiresAt.isAfter(now);
        }
    }

    public record TrainingAssignmentRecord(
            Long trainingAssignmentId,
            Long childId,
            String executionMode,
            String status,
            LocalDateTime dueAt,
            LocalDateTime createdAt
    ) {
    }

    public record TrainingAssignmentItemRecord(
            Long assignmentItemId,
            Long trainingAssignmentId,
            Long domainId,
            Long gameId,
            Integer difficultyLevelSnapshot
    ) {
    }

    public record SessionGameRecord(
            Long sessionGameId,
            Long domainId,
            Long gameId,
            Integer gameOrder
    ) {
    }
}
