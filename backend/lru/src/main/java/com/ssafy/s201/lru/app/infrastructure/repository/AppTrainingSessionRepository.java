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

    public boolean hasTrainingSessionToday(long childId, String executionMode) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.training_sessions ts
                    JOIN public.training_assignments ta
                      ON ta.training_assignment_id = ts.training_assignment_id
                    WHERE ts.child_id = :childId
                      AND UPPER(ta.execution_mode) = :executionMode
                      AND ts.started_at::date = CURRENT_DATE
                      AND (
                          UPPER(ts.status) IN ('STARTED', 'PROGRESSING', 'COMPLETED')
                          OR COALESCE(ts.is_completed, 0) = 1
                      )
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

    public Optional<ActiveTrainingSessionRecord> findActiveTrainingSession(long childId) {
        String sql = """
                SELECT
                    training_session_id,
                    training_assignment_id,
                    child_id,
                    status
                FROM public.training_sessions
                WHERE child_id = :childId
                  AND UPPER(status) IN ('STARTED', 'PROGRESSING')
                  AND COALESCE(is_completed, 0) = 0
                ORDER BY started_at DESC NULLS LAST, training_session_id DESC
                LIMIT 1
                """;

        List<ActiveTrainingSessionRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("childId", childId),
                (rs, rowNum) -> new ActiveTrainingSessionRecord(
                        rs.getLong("training_session_id"),
                        rs.getLong("training_assignment_id"),
                        rs.getLong("child_id"),
                        rs.getString("status")
                )
        );
        return rows.stream().findFirst();
    }

    public List<ActiveSessionGameRecord> findActiveSessionGames(long trainingSessionId) {
        String sql = """
                SELECT
                    tsg.session_game_id,
                    tsg.training_session_id,
                    tsg.domain_id,
                    tsg.game_id,
                    tsg.game_order,
                    tsg.status,
                    tai.assignment_item_id,
                    tai.training_assignment_id,
                    tai.difficulty_level_snapshot
                FROM public.training_session_games tsg
                JOIN public.training_sessions ts
                  ON ts.training_session_id = tsg.training_session_id
                LEFT JOIN public.training_assignment_items tai
                  ON tai.training_assignment_id = ts.training_assignment_id
                 AND tai.game_id = tsg.game_id
                WHERE tsg.training_session_id = :trainingSessionId
                ORDER BY tsg.game_order ASC, tsg.session_game_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("trainingSessionId", trainingSessionId),
                (rs, rowNum) -> new ActiveSessionGameRecord(
                        rs.getLong("session_game_id"),
                        rs.getLong("training_session_id"),
                        rs.getLong("domain_id"),
                        rs.getLong("game_id"),
                        rs.getInt("game_order"),
                        rs.getString("status"),
                        nullableLong(rs, "assignment_item_id"),
                        nullableLong(rs, "training_assignment_id"),
                        nullableInteger(rs, "difficulty_level_snapshot")
                )
        );
    }

    public Optional<Integer> findChildStampCount(long childId) {
        String sql = """
                SELECT COALESCE(stamp_count, 0) AS stamp_count
                FROM public.children
                WHERE child_id = :childId
                """;

        List<Integer> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("childId", childId),
                (rs, rowNum) -> rs.getInt("stamp_count")
        );
        return rows.stream().findFirst();
    }

    public Optional<ChildRewardProgressRecord> findChildRewardProgress(long childId) {
        String sql = """
                SELECT
                    child_id,
                    COALESCE(stamp_count, 0) AS stamp_count,
                    COALESCE(reward_cycle_completed, false) AS reward_cycle_completed,
                    last_rewarded_training_session_id
                FROM public.children
                WHERE child_id = :childId
                """;

        List<ChildRewardProgressRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("childId", childId),
                (rs, rowNum) -> childRewardProgressRecord(rs)
        );
        return rows.stream().findFirst();
    }

    public Optional<ChildRewardProgressRecord> lockChildRewardProgress(long childId) {
        String sql = """
                SELECT
                    child_id,
                    COALESCE(stamp_count, 0) AS stamp_count,
                    COALESCE(reward_cycle_completed, false) AS reward_cycle_completed,
                    last_rewarded_training_session_id
                FROM public.children
                WHERE child_id = :childId
                FOR UPDATE
                """;

        List<ChildRewardProgressRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("childId", childId),
                (rs, rowNum) -> childRewardProgressRecord(rs)
        );
        return rows.stream().findFirst();
    }

    public void resetCompletedRewardCycleIfNeeded(long childId) {
        String sql = """
                UPDATE public.children
                SET stamp_count = 0,
                    reward_cycle_completed = false
                WHERE child_id = :childId
                  AND COALESCE(reward_cycle_completed, false) = true
                  AND COALESCE(stamp_count, 0) >= 15
                """;

        jdbcTemplate.update(sql, new MapSqlParameterSource("childId", childId));
    }

    public Optional<TrainingSessionRewardEligibilityRecord> findRewardEligibility(
            long trainingSessionId,
            long childId
    ) {
        String sql = """
                SELECT
                    ts.training_session_id,
                    ts.child_id,
                    ts.status,
                    ts.is_completed,
                    COUNT(tsg.session_game_id)::int AS game_count,
                    COUNT(tsg.session_game_id) FILTER (WHERE UPPER(tsg.status) = 'COMPLETED')::int AS completed_game_count
                FROM public.training_sessions ts
                LEFT JOIN public.training_session_games tsg
                  ON tsg.training_session_id = ts.training_session_id
                WHERE ts.training_session_id = :trainingSessionId
                  AND ts.child_id = :childId
                GROUP BY ts.training_session_id, ts.child_id, ts.status, ts.is_completed
                """;

        List<TrainingSessionRewardEligibilityRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("childId", childId),
                (rs, rowNum) -> new TrainingSessionRewardEligibilityRecord(
                        rs.getLong("training_session_id"),
                        rs.getLong("child_id"),
                        rs.getString("status"),
                        rs.getInt("is_completed"),
                        rs.getInt("game_count"),
                        rs.getInt("completed_game_count")
                )
        );
        return rows.stream().findFirst();
    }

    public Optional<TrainingSessionRewardRecord> findRewardByTrainingSession(long trainingSessionId) {
        String sql = """
                SELECT
                    training_session_id,
                    child_id,
                    stamp_count_before,
                    stamp_count_after,
                    max_stamp_count,
                    cycle_completed
                FROM public.training_session_rewards
                WHERE training_session_id = :trainingSessionId
                """;

        List<TrainingSessionRewardRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("trainingSessionId", trainingSessionId),
                (rs, rowNum) -> trainingSessionRewardRecord(rs)
        );
        return rows.stream().findFirst();
    }

    public boolean insertTrainingSessionReward(
            long trainingSessionId,
            long childId,
            int stampCountBefore,
            int stampCountAfter,
            int maxStampCount,
            boolean cycleCompleted
    ) {
        String sql = """
                INSERT INTO public.training_session_rewards (
                    training_session_id,
                    child_id,
                    stamp_count_before,
                    stamp_count_after,
                    max_stamp_count,
                    cycle_completed,
                    created_at
                )
                VALUES (
                    :trainingSessionId,
                    :childId,
                    :stampCountBefore,
                    :stampCountAfter,
                    :maxStampCount,
                    :cycleCompleted,
                    now()
                )
                ON CONFLICT (training_session_id) DO NOTHING
                """;

        int insertedCount = jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("childId", childId)
                        .addValue("stampCountBefore", stampCountBefore)
                        .addValue("stampCountAfter", stampCountAfter)
                        .addValue("maxStampCount", maxStampCount)
                        .addValue("cycleCompleted", cycleCompleted)
        );
        return insertedCount > 0;
    }

    public int updateChildRewardProgress(
            long childId,
            int stampCount,
            boolean cycleCompleted,
            long lastRewardedTrainingSessionId
    ) {
        String sql = """
                UPDATE public.children
                SET stamp_count = :stampCount,
                    reward_cycle_completed = :cycleCompleted,
                    last_rewarded_training_session_id = :lastRewardedTrainingSessionId
                WHERE child_id = :childId
                """;

        return jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("stampCount", stampCount)
                        .addValue("cycleCompleted", cycleCompleted)
                        .addValue("lastRewardedTrainingSessionId", lastRewardedTrainingSessionId)
        );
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

    private ChildRewardProgressRecord childRewardProgressRecord(ResultSet rs) throws SQLException {
        long lastRewardedTrainingSessionId = rs.getLong("last_rewarded_training_session_id");
        Long nullableLastRewardedTrainingSessionId = rs.wasNull() ? null : lastRewardedTrainingSessionId;
        return new ChildRewardProgressRecord(
                rs.getLong("child_id"),
                rs.getInt("stamp_count"),
                rs.getBoolean("reward_cycle_completed"),
                nullableLastRewardedTrainingSessionId
        );
    }

    private TrainingSessionRewardRecord trainingSessionRewardRecord(ResultSet rs) throws SQLException {
        return new TrainingSessionRewardRecord(
                rs.getLong("training_session_id"),
                rs.getLong("child_id"),
                rs.getInt("stamp_count_before"),
                rs.getInt("stamp_count_after"),
                rs.getInt("max_stamp_count"),
                rs.getBoolean("cycle_completed")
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

    private Long nullableLong(ResultSet rs, String column) throws SQLException {
        long value = rs.getLong(column);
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

    public record ActiveTrainingSessionRecord(
            Long trainingSessionId,
            Long trainingAssignmentId,
            Long childId,
            String status
    ) {
    }

    public record ActiveSessionGameRecord(
            Long sessionGameId,
            Long trainingSessionId,
            Long domainId,
            Long gameId,
            Integer gameOrder,
            String status,
            Long assignmentItemId,
            Long trainingAssignmentId,
            Integer difficultyLevelSnapshot
    ) {
        public TrainingAssignmentItemRecord toAssignmentItem() {
            return new TrainingAssignmentItemRecord(
                    assignmentItemId,
                    trainingAssignmentId,
                    domainId,
                    gameId,
                    difficultyLevelSnapshot
            );
        }
    }

    public record ChildRewardProgressRecord(
            Long childId,
            Integer stampCount,
            Boolean cycleCompleted,
            Long lastRewardedTrainingSessionId
    ) {
    }

    public record TrainingSessionRewardEligibilityRecord(
            Long trainingSessionId,
            Long childId,
            String status,
            Integer completedFlag,
            Integer gameCount,
            Integer completedGameCount
    ) {
        public boolean isCompleted() {
            return "COMPLETED".equalsIgnoreCase(status) || Integer.valueOf(1).equals(completedFlag);
        }

        public boolean hasAllGamesCompleted() {
            return gameCount != null
                    && gameCount >= 4
                    && completedGameCount != null
                    && completedGameCount.equals(gameCount);
        }
    }

    public record TrainingSessionRewardRecord(
            Long trainingSessionId,
            Long childId,
            Integer stampCountBefore,
            Integer stampCountAfter,
            Integer maxStampCount,
            Boolean cycleCompleted
    ) {
    }
}
