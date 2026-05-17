package com.ssafy.s201.lru.counselor.infrastructure;

import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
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

    public List<ChildRecord> findChildrenByName(String childName, long counselorId) {
        String sql = """
                SELECT child_id, counselor_id, name, age
                FROM public.children
                WHERE counselor_id = :counselorId
                  AND lower(name) = lower(:childName)
                ORDER BY child_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childName", childName)
                        .addValue("counselorId", counselorId),
                (rs, rowNum) -> toChildRecord(rs)
        );
    }

    public List<ChildRecord> findChildrenByCounselor(long counselorId) {
        String sql = """
                SELECT child_id, counselor_id, name, age
                FROM public.children
                WHERE counselor_id = :counselorId
                ORDER BY child_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource().addValue("counselorId", counselorId),
                (rs, rowNum) -> toChildRecord(rs)
        );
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

    public List<SessionRecord> findCompletedSessionsBetween(
            long childId,
            LocalDate fromDate,
            LocalDate toDate,
            int limit
    ) {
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
                  AND COALESCE(ts.ended_at, ts.started_at, ts.created_at) >= :fromDateTime
                  AND COALESCE(ts.ended_at, ts.started_at, ts.created_at) < :toDateTime
                ORDER BY COALESCE(ts.ended_at, ts.started_at, ts.created_at) ASC,
                         ts.training_session_id ASC
                LIMIT :limit
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("fromDateTime", fromDate.atStartOfDay())
                        .addValue("toDateTime", toDate.plusDays(1).atStartOfDay())
                        .addValue("limit", limit),
                (rs, rowNum) -> toSessionRecord(rs)
        );
    }

    public Optional<SessionRecord> findFirstCompletedSession(long childId) {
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
                ORDER BY COALESCE(ts.ended_at, ts.started_at, ts.created_at) ASC,
                         ts.training_session_id ASC
                LIMIT 1
                """;

        List<SessionRecord> sessions = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("childId", childId),
                (rs, rowNum) -> toSessionRecord(rs)
        );
        return sessions.stream().findFirst();
    }

    public List<WrongProblemRecord> findWrongProblems(
            long childId,
            Collection<Long> trainingSessionIds,
            int limit
    ) {
        if (trainingSessionIds == null || trainingSessionIds.isEmpty()) {
            return List.of();
        }

        String sql = """
                WITH wrong_base AS (
                    SELECT pr.*
                    FROM public.training_session_problem_results pr
                    INNER JOIN public.training_sessions ts
                        ON ts.training_session_id = pr.training_session_id
                    WHERE ts.child_id = :childId
                      AND pr.training_session_id IN (:trainingSessionIds)
                      AND pr.is_correct = 0
                    ORDER BY pr.training_session_id DESC, pr.created_at ASC, pr.problem_result_id ASC
                    LIMIT :limit
                )
                SELECT
                    pr.problem_result_id,
                    pr.training_session_id,
                    pr.session_game_id,
                    pr.problem_id,
                    pr.game_id,
                    gd.name_ko AS domain_name,
                    g.name_ko AS game_name,
                    p.title AS problem_title,
                    p.stem_text,
                    p.question_text,
                    p.instruction_text,
                    p.difficulty_level,
                    p.content_config::text AS content_config,
                    p.rule_config::text AS rule_config,
                    choices.choices_json::text AS choices_json,
                    problem_assets.problem_assets_json::text AS problem_assets_json,
                    choice_assets.choice_assets_json::text AS choice_assets_json,
                    pr.selected_answer,
                    pr.is_correct,
                    pr.duration_ms,
                    pr.answer_change_count,
                    pr.result_payload::text AS result_payload,
                    pr.created_at
                FROM wrong_base pr
                INNER JOIN public.training_session_games tsg
                    ON tsg.session_game_id = pr.session_game_id
                LEFT JOIN public.games g
                    ON g.game_id = pr.game_id
                LEFT JOIN public.game_domains gd
                    ON gd.domain_id = tsg.domain_id
                LEFT JOIN public.problems p
                    ON p.problem_id = pr.problem_id
                LEFT JOIN LATERAL (
                    SELECT COALESCE(jsonb_agg(jsonb_build_object(
                        'choiceId', pc.choice_id,
                        'choiceNo', pc.choice_no,
                        'choiceText', pc.choice_text,
                        'isCorrect', pc.is_correct,
                        'choiceConfig', pc.choice_config
                    ) ORDER BY pc.choice_no ASC, pc.choice_id ASC), '[]'::jsonb) AS choices_json
                    FROM public.problem_choices pc
                    WHERE pc.problem_id = pr.problem_id
                ) choices ON true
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
                    WHERE pa.problem_id = pr.problem_id
                ) problem_assets ON true
                LEFT JOIN LATERAL (
                    SELECT COALESCE(jsonb_agg(jsonb_build_object(
                        'choiceAssetId', ca.choice_asset_id,
                        'choiceId', ca.choice_id,
                        'assetId', ca.asset_id,
                        'assetType', a.asset_type,
                        'assetRole', ca.asset_role,
                        'bucketName', av.bucket_name,
                        'objectKey', av.object_key
                    ) ORDER BY ca.choice_id ASC, ca.choice_asset_id ASC), '[]'::jsonb) AS choice_assets_json
                    FROM public.problem_choices pc
                    JOIN public.choice_assets ca
                        ON ca.choice_id = pc.choice_id
                    JOIN public.assets a
                        ON a.asset_id = ca.asset_id
                    LEFT JOIN public.asset_versions av
                        ON av.asset_version_id = a.current_version_id
                    WHERE pc.problem_id = pr.problem_id
                ) choice_assets ON true
                ORDER BY pr.training_session_id DESC, pr.created_at ASC, pr.problem_result_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("trainingSessionIds", trainingSessionIds)
                        .addValue("limit", limit),
                (rs, rowNum) -> new WrongProblemRecord(
                        rs.getLong("problem_result_id"),
                        rs.getLong("training_session_id"),
                        rs.getLong("session_game_id"),
                        nullableLong(rs, "problem_id"),
                        nullableLong(rs, "game_id"),
                        rs.getString("domain_name"),
                        rs.getString("game_name"),
                        rs.getString("problem_title"),
                        rs.getString("stem_text"),
                        rs.getString("question_text"),
                        rs.getString("instruction_text"),
                        nullableInteger(rs, "difficulty_level"),
                        rs.getString("content_config"),
                        rs.getString("rule_config"),
                        rs.getString("choices_json"),
                        rs.getString("problem_assets_json"),
                        rs.getString("choice_assets_json"),
                        rs.getString("selected_answer"),
                        rs.getInt("is_correct"),
                        nullableInteger(rs, "duration_ms"),
                        nullableInteger(rs, "answer_change_count"),
                        rs.getString("result_payload"),
                        localDateTime(rs, "created_at")
                )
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

    private Long nullableLong(ResultSet rs, String column) throws SQLException {
        long value = rs.getLong(column);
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

    public record WrongProblemRecord(
            Long problemResultId,
            Long trainingSessionId,
            Long sessionGameId,
            Long problemId,
            Long gameId,
            String domainName,
            String gameName,
            String problemTitle,
            String stemText,
            String questionText,
            String instructionText,
            Integer difficultyLevel,
            String contentConfig,
            String ruleConfig,
            String choicesJson,
            String problemAssetsJson,
            String choiceAssetsJson,
            String selectedAnswer,
            Integer isCorrect,
            Integer durationMs,
            Integer answerChangeCount,
            String resultPayload,
            LocalDateTime createdAt
    ) {
    }
}
