package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.CreateTrainingAssignmentItemRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.TrainingAssignmentDetailResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.TrainingAssignmentItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.TrainingAssignmentSummaryResponse;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class CounselorTrainingAssignmentRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public CounselorTrainingAssignmentRepository(
            NamedParameterJdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public boolean existsChild(long childId, long counselorId) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.children
                    WHERE child_id = :childId
                      AND counselor_id = :counselorId
                )
                """;
        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("counselorId", counselorId),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public Optional<Long> findLatestAssignmentIdForDate(
            long childId,
            String executionMode,
            LocalDate dueDate
    ) {
        String sql = """
                SELECT training_assignment_id
                FROM public.training_assignments
                WHERE child_id = :childId
                  AND execution_mode = :executionMode
                  AND due_at >= :startDateTime
                  AND due_at < :endDateTime
                ORDER BY created_at DESC, training_assignment_id DESC
                LIMIT 1
                """;

        List<Long> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("executionMode", executionMode)
                        .addValue("startDateTime", dueDate.atStartOfDay())
                        .addValue("endDateTime", dueDate.plusDays(1).atStartOfDay()),
                (rs, rowNum) -> rs.getLong("training_assignment_id")
        );
        return rows.stream().findFirst();
    }

    public boolean hasAnySession(long assignmentId) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.training_sessions
                    WHERE training_assignment_id = :assignmentId
                )
                """;
        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("assignmentId", assignmentId),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public long insertTrainingAssignment(
            long childId,
            long counselorId,
            String executionMode,
            String status,
            LocalDateTime dueAt
    ) {
        String sql = """
                INSERT INTO public.training_assignments (
                    child_id,
                    counselor_id,
                    execution_mode,
                    status,
                    due_at,
                    created_at
                )
                VALUES (
                    :childId,
                    :counselorId,
                    :executionMode,
                    :status,
                    :dueAt,
                    now()
                )
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("counselorId", counselorId)
                .addValue("executionMode", executionMode)
                .addValue("status", status)
                .addValue("dueAt", dueAt);

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, params, keyHolder, new String[]{"training_assignment_id"});
        if (keyHolder.getKey() == null) {
            throw new IllegalStateException("Failed to create training assignment");
        }
        return keyHolder.getKey().longValue();
    }

    public void updateTrainingAssignment(
            long assignmentId,
            long counselorId,
            String executionMode,
            String status,
            LocalDateTime dueAt
    ) {
        String sql = """
                UPDATE public.training_assignments
                SET counselor_id = :counselorId,
                    execution_mode = :executionMode,
                    status = :status,
                    due_at = :dueAt
                WHERE training_assignment_id = :assignmentId
                """;

        jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("assignmentId", assignmentId)
                        .addValue("counselorId", counselorId)
                        .addValue("executionMode", executionMode)
                        .addValue("status", status)
                        .addValue("dueAt", dueAt)
        );
    }

    public long insertTrainingAssignmentItem(
            long trainingAssignmentId,
            CreateTrainingAssignmentItemRequest item,
            int gameOrder
    ) {
        String sql = """
                INSERT INTO public.training_assignment_items (
                    training_assignment_id,
                    domain_id,
                    game_id,
                    difficulty_level_snapshot,
                    problem_count_snapshot,
                    time_limit_seconds_override,
                    generated_payload,
                    created_at
                )
                VALUES (
                    :trainingAssignmentId,
                    :domainId,
                    :gameId,
                    :difficultyLevelSnapshot,
                    :problemCountSnapshot,
                    :timeLimitSecondsOverride,
                    CAST(:generatedPayload AS jsonb),
                    now()
                )
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("trainingAssignmentId", trainingAssignmentId)
                .addValue("domainId", item.domainId())
                .addValue("gameId", item.gameId())
                .addValue("difficultyLevelSnapshot", item.difficultyLevelSnapshot())
                .addValue("problemCountSnapshot", null)
                .addValue("timeLimitSecondsOverride", null)
                .addValue("generatedPayload", null);

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, params, keyHolder, new String[]{"assignment_item_id"});
        if (keyHolder.getKey() == null) {
            throw new IllegalStateException("Failed to create training assignment item");
        }
        return keyHolder.getKey().longValue();
    }

    public void deleteTrainingAssignmentItems(long assignmentId) {
        String sql = """
                DELETE FROM public.training_assignment_items
                WHERE training_assignment_id = :assignmentId
                """;
        jdbcTemplate.update(sql, new MapSqlParameterSource("assignmentId", assignmentId));
    }

    public boolean deleteTrainingAssignment(long assignmentId, long counselorId) {
        String sql = """
                DELETE FROM public.training_assignments
                WHERE training_assignment_id = :assignmentId
                  AND counselor_id = :counselorId
                """;

        int deletedCount = jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("assignmentId", assignmentId)
                        .addValue("counselorId", counselorId)
        );
        return deletedCount > 0;
    }

    public Optional<TrainingAssignmentDetailResponse> findDetailById(long assignmentId) {
        return findDetailById(assignmentId, null);
    }

    public Optional<TrainingAssignmentDetailResponse> findDetailById(long assignmentId, Long counselorId) {
        String assignmentSql = """
                SELECT
                    training_assignment_id,
                    child_id,
                    counselor_id,
                    execution_mode,
                    status,
                    due_at,
                    created_at
                FROM public.training_assignments
                WHERE training_assignment_id = :assignmentId
                """;

        MapSqlParameterSource params = new MapSqlParameterSource("assignmentId", assignmentId);
        if (counselorId != null) {
            assignmentSql = assignmentSql + "  AND counselor_id = :counselorId\n";
            params.addValue("counselorId", counselorId);
        }

        List<AssignmentHeader> headers = jdbcTemplate.query(
                assignmentSql,
                params,
                (rs, rowNum) -> new AssignmentHeader(
                        rs.getLong("training_assignment_id"),
                        rs.getLong("child_id"),
                        rs.getLong("counselor_id"),
                        rs.getString("execution_mode"),
                        rs.getString("status"),
                        localDateTime(rs, "due_at"),
                        localDateTime(rs, "created_at")
                )
        );
        if (headers.isEmpty()) {
            return Optional.empty();
        }

        AssignmentHeader header = headers.get(0);
        return Optional.of(new TrainingAssignmentDetailResponse(
                header.trainingAssignmentId(),
                header.childId(),
                header.counselorId(),
                header.executionMode(),
                header.status(),
                header.dueAt(),
                header.createdAt(),
                findItems(assignmentId)
        ));
    }

    public long countSummaries(Long childId, Long counselorId, LocalDate date, String executionMode) {
        StringBuilder sql = new StringBuilder("""
                SELECT COUNT(*)
                FROM public.training_assignments
                WHERE child_id = :childId
                  AND counselor_id = :counselorId
                """);
        MapSqlParameterSource params = summaryParams(childId, counselorId, date, executionMode);
        appendSummaryFilters(sql, date, executionMode);
        Long total = jdbcTemplate.queryForObject(sql.toString(), params, Long.class);
        return total == null ? 0L : total;
    }

    public List<TrainingAssignmentSummaryResponse> findSummaries(
            Long childId,
            Long counselorId,
            LocalDate date,
            String executionMode,
            int page,
            int size
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT
                    a.training_assignment_id,
                    a.child_id,
                    a.counselor_id,
                    a.execution_mode,
                    a.status,
                    a.due_at,
                    a.created_at,
                    COUNT(i.assignment_item_id) AS item_count
                FROM public.training_assignments a
                LEFT JOIN public.training_assignment_items i
                    ON i.training_assignment_id = a.training_assignment_id
                WHERE a.child_id = :childId
                  AND a.counselor_id = :counselorId
                """);
        MapSqlParameterSource params = summaryParams(childId, counselorId, date, executionMode)
                .addValue("limit", size)
                .addValue("offset", page * size);
        appendSummaryFilters(sql, date, executionMode);
        sql.append("""
                GROUP BY
                    a.training_assignment_id,
                    a.child_id,
                    a.counselor_id,
                    a.execution_mode,
                    a.status,
                    a.due_at,
                    a.created_at
                ORDER BY a.created_at DESC, a.training_assignment_id DESC
                LIMIT :limit OFFSET :offset
                """);

        return jdbcTemplate.query(sql.toString(), params, (rs, rowNum) -> new TrainingAssignmentSummaryResponse(
                rs.getLong("training_assignment_id"),
                rs.getLong("child_id"),
                rs.getLong("counselor_id"),
                rs.getString("execution_mode"),
                rs.getString("status"),
                localDateTime(rs, "due_at"),
                localDateTime(rs, "created_at"),
                rs.getInt("item_count")
        ));
    }

    private List<TrainingAssignmentItemResponse> findItems(long assignmentId) {
        String sql = """
                SELECT
                    assignment_item_id,
                    domain_id,
                    game_id,
                    difficulty_level_snapshot,
                    problem_count_snapshot,
                    time_limit_seconds_override,
                    generated_payload,
                    created_at
                FROM public.training_assignment_items
                WHERE training_assignment_id = :assignmentId
                ORDER BY assignment_item_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("assignmentId", assignmentId),
                (rs, rowNum) -> new TrainingAssignmentItemResponse(
                        rs.getLong("assignment_item_id"),
                        rs.getLong("domain_id"),
                        rs.getLong("game_id"),
                        nullableInteger(rs, "difficulty_level_snapshot"),
                        nullableInteger(rs, "problem_count_snapshot"),
                        nullableInteger(rs, "time_limit_seconds_override"),
                        readPayload(rs.getString("generated_payload")),
                        localDateTime(rs, "created_at")
                )
        );
    }

    private MapSqlParameterSource summaryParams(
            Long childId,
            Long counselorId,
            LocalDate date,
            String executionMode
    ) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("counselorId", counselorId);
        if (date != null) {
            params.addValue("startDateTime", date.atStartOfDay());
            params.addValue("endDateTime", date.plusDays(1).atStartOfDay());
        }
        if (executionMode != null) {
            params.addValue("executionMode", executionMode);
        }
        return params;
    }

    private void appendSummaryFilters(StringBuilder sql, LocalDate date, String executionMode) {
        if (date != null) {
            sql.append(" AND due_at >= :startDateTime AND due_at < :endDateTime\n");
        }
        if (executionMode != null) {
            sql.append(" AND execution_mode = :executionMode\n");
        }
    }

    private Object readPayload(String payload) {
        if (payload == null || payload.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(payload, Object.class);
        } catch (JsonProcessingException exception) {
            return payload;
        }
    }

    private Integer nullableInteger(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }

    private LocalDateTime localDateTime(ResultSet rs, String column) throws SQLException {
        Timestamp timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    private record AssignmentHeader(
            Long trainingAssignmentId,
            Long childId,
            Long counselorId,
            String executionMode,
            String status,
            LocalDateTime dueAt,
            LocalDateTime createdAt
    ) {
    }
}
