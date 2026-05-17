package com.ssafy.s201.lru.counselor.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AiAnalysisRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public AiAnalysisRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public boolean existsChildForCounselor(long childId, long counselorId) {
        Boolean exists = jdbcTemplate.queryForObject(
                """
                        SELECT EXISTS (
                            SELECT 1
                            FROM public.children
                            WHERE child_id = :childId
                              AND counselor_id = :counselorId
                        )
                        """,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("counselorId", counselorId),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public Optional<SessionRecord> findLatestCompletedSession(long childId) {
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
                LIMIT 1
                """;

        List<SessionRecord> sessions = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("childId", childId),
                (rs, rowNum) -> toSessionRecord(rs)
        );
        return sessions.stream().findFirst();
    }

    public Optional<SessionRecord> findSession(long trainingSessionId) {
        return findSession(trainingSessionId, null);
    }

    public Optional<SessionRecord> findSession(long trainingSessionId, Long counselorId) {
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
                WHERE ts.training_session_id = :trainingSessionId
                """;
        MapSqlParameterSource params = new MapSqlParameterSource("trainingSessionId", trainingSessionId);
        if (counselorId != null) {
            sql += " AND c.counselor_id = :counselorId\n";
            params.addValue("counselorId", counselorId);
        }

        List<SessionRecord> sessions = jdbcTemplate.query(
                sql,
                params,
                (rs, rowNum) -> toSessionRecord(rs)
        );
        return sessions.stream().findFirst();
    }

    public List<GameMetricRecord> findGameMetrics(long trainingSessionId) {
        String sql = """
                WITH representative_session_games AS (
                    SELECT
                        session_game_id,
                        domain_id,
                        game_id,
                        difficulty_level_snapshot,
                        game_order,
                        game_average_focus_score
                    FROM (
                        SELECT
                            tsg.session_game_id,
                            tsg.domain_id,
                            tsg.game_id,
                            tsg.difficulty_level_snapshot,
                            tsg.game_order,
                            tsg.game_average_focus_score,
                            ROW_NUMBER() OVER (
                                PARTITION BY tsg.domain_id
                                ORDER BY
                                    tsg.difficulty_level_snapshot DESC NULLS LAST,
                                    tsg.game_order ASC NULLS LAST,
                                    tsg.session_game_id ASC
                            ) AS row_no
                        FROM public.training_session_games tsg
                        WHERE tsg.training_session_id = :trainingSessionId
                    ) ranked
                    WHERE ranked.row_no = 1
                )
                SELECT
                    tsg.session_game_id,
                    tsg.domain_id,
                    gd.domain_code,
                    gd.name_ko AS domain_name,
                    tsg.game_id,
                    g.game_code,
                    g.name_ko AS game_name,
                    tsg.difficulty_level_snapshot,
                    COUNT(*) AS problem_count,
                    SUM(CASE WHEN pr.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count,
                    SUM(CASE WHEN pr.is_correct = 0 THEN 1 ELSE 0 END) AS wrong_count,
                    AVG(CASE WHEN pr.is_correct = 1 THEN 100.0 ELSE 0.0 END) AS accuracy,
                    AVG(pr.duration_ms) AS avg_duration_ms,
                    SUM(COALESCE(pr.answer_change_count, 0)) AS answer_change_count,
                    SUM(
                        CASE
                            WHEN pr.duration_ms IS NOT NULL
                                 AND pr.duration_ms <= 200
                                 AND pr.is_correct = 0
                                THEN 1
                            ELSE 0
                        END
                    ) AS too_fast_wrong_count
                    ,
                    AVG(tsg.game_average_focus_score) AS avg_focus_score,
                    AVG(attention.focused_ratio) AS focused_ratio,
                    AVG(attention.away_ratio) AS away_ratio,
                    AVG(attention.drowsy_ratio) AS drowsy_ratio
                FROM public.training_session_problem_results pr
                INNER JOIN representative_session_games tsg
                    ON tsg.session_game_id = pr.session_game_id
                LEFT JOIN public.games g
                    ON g.game_id = tsg.game_id
                LEFT JOIN public.game_domains gd
                    ON gd.domain_id = tsg.domain_id
                LEFT JOIN public.training_session_attention_summaries attention
                    ON attention.training_session_id = pr.training_session_id
                   AND attention.session_game_id = tsg.session_game_id
                   AND attention.scope_type = 'GAME'
                WHERE pr.training_session_id = :trainingSessionId
                  AND COALESCE(pr.result_type, '') <> 'SPLIT_SOURCE'
                GROUP BY
                    tsg.session_game_id,
                    tsg.domain_id,
                    gd.domain_code,
                    gd.name_ko,
                    tsg.game_id,
                    tsg.difficulty_level_snapshot,
                    tsg.game_order,
                    g.game_code,
                    g.name_ko
                ORDER BY tsg.domain_id ASC, tsg.game_order ASC, tsg.session_game_id ASC, tsg.game_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("trainingSessionId", trainingSessionId),
                (rs, rowNum) -> new GameMetricRecord(
                        nullableLong(rs, "session_game_id"),
                        nullableLong(rs, "domain_id"),
                        rs.getString("domain_code"),
                        rs.getString("domain_name"),
                        nullableLong(rs, "game_id"),
                        rs.getString("game_code"),
                        rs.getString("game_name"),
                        rs.getInt("problem_count"),
                        nullableDouble(rs, "accuracy"),
                        nullableDouble(rs, "avg_duration_ms"),
                        nullableInteger(rs, "answer_change_count"),
                        nullableInteger(rs, "too_fast_wrong_count"),
                        nullableInteger(rs, "difficulty_level_snapshot"),
                        nullableInteger(rs, "correct_count"),
                        nullableInteger(rs, "wrong_count"),
                        nullableDouble(rs, "avg_focus_score"),
                        nullableDouble(rs, "focused_ratio"),
                        nullableDouble(rs, "away_ratio"),
                        nullableDouble(rs, "drowsy_ratio")
                )
        );
    }

    public Map<Long, List<GameMetricRecord>> findGameMetricsBySessionIds(Collection<Long> trainingSessionIds) {
        if (trainingSessionIds == null || trainingSessionIds.isEmpty()) {
            return Map.of();
        }

        String sql = """
                SELECT
                    pr.training_session_id,
                    tsg.session_game_id,
                    tsg.domain_id,
                    gd.domain_code,
                    gd.name_ko AS domain_name,
                    pr.game_id,
                    g.game_code,
                    g.name_ko AS game_name,
                    COUNT(*) AS problem_count,
                    AVG(CASE WHEN pr.is_correct = 1 THEN 100.0 ELSE 0.0 END) AS accuracy,
                    AVG(pr.duration_ms) AS avg_duration_ms,
                    SUM(COALESCE(pr.answer_change_count, 0)) AS answer_change_count,
                    SUM(
                        CASE
                            WHEN pr.duration_ms IS NOT NULL
                                 AND pr.duration_ms <= 200
                                 AND pr.is_correct = 0
                                THEN 1
                            ELSE 0
                        END
                    ) AS too_fast_wrong_count
                FROM public.training_session_problem_results pr
                INNER JOIN public.training_session_games tsg
                    ON tsg.session_game_id = pr.session_game_id
                LEFT JOIN public.games g
                    ON g.game_id = pr.game_id
                LEFT JOIN public.game_domains gd
                    ON gd.domain_id = tsg.domain_id
                WHERE pr.training_session_id IN (:trainingSessionIds)
                  AND COALESCE(pr.result_type, '') <> 'SPLIT_SOURCE'
                GROUP BY
                    pr.training_session_id,
                    tsg.session_game_id,
                    tsg.domain_id,
                    gd.domain_code,
                    gd.name_ko,
                    pr.game_id,
                    g.game_code,
                    g.name_ko
                ORDER BY pr.training_session_id ASC, tsg.domain_id ASC, tsg.session_game_id ASC, pr.game_id ASC
                """;

        Map<Long, List<GameMetricRecord>> metricsBySession = new LinkedHashMap<>();
        jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("trainingSessionIds", trainingSessionIds),
                rs -> {
                    Long trainingSessionId = rs.getLong("training_session_id");
                    metricsBySession.computeIfAbsent(trainingSessionId, ignored -> new java.util.ArrayList<>())
                            .add(new GameMetricRecord(
                                    nullableLong(rs, "session_game_id"),
                                    nullableLong(rs, "domain_id"),
                                    rs.getString("domain_code"),
                                    rs.getString("domain_name"),
                                    nullableLong(rs, "game_id"),
                                    rs.getString("game_code"),
                                    rs.getString("game_name"),
                                    rs.getInt("problem_count"),
                                    nullableDouble(rs, "accuracy"),
                                    nullableDouble(rs, "avg_duration_ms"),
                                    nullableInteger(rs, "answer_change_count"),
                                    nullableInteger(rs, "too_fast_wrong_count"),
                                    null,
                                    null,
                                    null,
                                    null,
                                    null,
                                    null,
                                    null
                            ));
                }
        );
        return metricsBySession;
    }

    public Optional<AttentionSummaryRecord> findAttentionSummary(long trainingSessionId) {
        String sql = """
                SELECT
                    AVG(avg_engagement_score) AS avg_engagement_score,
                    AVG(focused_ratio) AS focused_ratio,
                    AVG(wandering_ratio) AS wandering_ratio,
                    AVG(drowsy_ratio) AS drowsy_ratio,
                    AVG(away_ratio) AS away_ratio,
                    AVG(avg_eye_open_score) AS avg_eye_open_score,
                    AVG(avg_gaze_center_score) AS avg_gaze_center_score,
                    AVG(avg_face_present_score) AS avg_face_present_score,
                    MAX(max_away_duration_ms) AS max_away_duration_ms,
                    SUM(total_away_duration_ms) AS total_away_duration_ms
                FROM public.training_session_attention_summaries
                WHERE training_session_id = :trainingSessionId
                  AND scope_type = 'SESSION'
                """;

        List<AttentionSummaryRecord> summaries = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("trainingSessionId", trainingSessionId),
                (rs, rowNum) -> {
                    Double engagementScore = nullableDouble(rs, "avg_engagement_score");
                    if (engagementScore == null) {
                        return null;
                    }
                    return new AttentionSummaryRecord(
                            engagementScore,
                            nullableDouble(rs, "focused_ratio"),
                            nullableDouble(rs, "wandering_ratio"),
                            nullableDouble(rs, "drowsy_ratio"),
                            nullableDouble(rs, "away_ratio"),
                            nullableDouble(rs, "avg_eye_open_score"),
                            nullableDouble(rs, "avg_gaze_center_score"),
                            nullableDouble(rs, "avg_face_present_score"),
                            nullableInteger(rs, "max_away_duration_ms"),
                            nullableInteger(rs, "total_away_duration_ms")
                    );
                }
        );
        return summaries.stream().filter(item -> item != null).findFirst();
    }

    public Map<Long, AttentionSummaryRecord> findAttentionSummariesBySessionIds(
            Collection<Long> trainingSessionIds
    ) {
        if (trainingSessionIds == null || trainingSessionIds.isEmpty()) {
            return Map.of();
        }

        String sql = """
                SELECT
                    training_session_id,
                    AVG(avg_engagement_score) AS avg_engagement_score,
                    AVG(focused_ratio) AS focused_ratio,
                    AVG(wandering_ratio) AS wandering_ratio,
                    AVG(drowsy_ratio) AS drowsy_ratio,
                    AVG(away_ratio) AS away_ratio,
                    AVG(avg_eye_open_score) AS avg_eye_open_score,
                    AVG(avg_gaze_center_score) AS avg_gaze_center_score,
                    AVG(avg_face_present_score) AS avg_face_present_score,
                    MAX(max_away_duration_ms) AS max_away_duration_ms,
                    SUM(total_away_duration_ms) AS total_away_duration_ms
                FROM public.training_session_attention_summaries
                WHERE training_session_id IN (:trainingSessionIds)
                  AND scope_type = 'SESSION'
                GROUP BY training_session_id
                """;

        Map<Long, AttentionSummaryRecord> summariesBySession = new LinkedHashMap<>();
        jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("trainingSessionIds", trainingSessionIds),
                rs -> {
                    Double engagementScore = nullableDouble(rs, "avg_engagement_score");
                    if (engagementScore == null) {
                        return;
                    }
                    summariesBySession.put(
                            rs.getLong("training_session_id"),
                            new AttentionSummaryRecord(
                                    engagementScore,
                                    nullableDouble(rs, "focused_ratio"),
                                    nullableDouble(rs, "wandering_ratio"),
                                    nullableDouble(rs, "drowsy_ratio"),
                                    nullableDouble(rs, "away_ratio"),
                                    nullableDouble(rs, "avg_eye_open_score"),
                                    nullableDouble(rs, "avg_gaze_center_score"),
                                    nullableDouble(rs, "avg_face_present_score"),
                                    nullableInteger(rs, "max_away_duration_ms"),
                                    nullableInteger(rs, "total_away_duration_ms")
                            )
                    );
                }
        );
        return summariesBySession;
    }

    public Optional<AttentionWindowQualityRecord> findAttentionWindowQuality(long trainingSessionId) {
        String sql = """
                SELECT
                    COUNT(*) AS window_count,
                    SUM(sample_count) AS sample_count,
                    AVG(avg_input_quality_score) AS avg_input_quality_score,
                    AVG(avg_blur_score) AS avg_blur_score,
                    AVG(avg_occlusion_score) AS avg_occlusion_score,
                    AVG(face_present_score) AS avg_face_present_score,
                    AVG(engagement_score) AS avg_engagement_score
                FROM public.training_session_attention_windows
                WHERE training_session_id = :trainingSessionId
                """;

        try {
            List<AttentionWindowQualityRecord> records = jdbcTemplate.query(
                    sql,
                    new MapSqlParameterSource("trainingSessionId", trainingSessionId),
                    (rs, rowNum) -> {
                        int windowCount = rs.getInt("window_count");
                        if (windowCount <= 0) {
                            return null;
                        }
                        return new AttentionWindowQualityRecord(
                                windowCount,
                                nullableInteger(rs, "sample_count"),
                                nullableDouble(rs, "avg_input_quality_score"),
                                nullableDouble(rs, "avg_blur_score"),
                                nullableDouble(rs, "avg_occlusion_score"),
                                nullableDouble(rs, "avg_face_present_score"),
                                nullableDouble(rs, "avg_engagement_score")
                        );
                    }
            );
            return records.stream().filter(item -> item != null).findFirst();
        } catch (DataAccessException ignored) {
            return Optional.empty();
        }
    }

    public Map<Long, AttentionWindowQualityRecord> findAttentionWindowQualitiesBySessionIds(
            Collection<Long> trainingSessionIds
    ) {
        if (trainingSessionIds == null || trainingSessionIds.isEmpty()) {
            return Map.of();
        }

        String sql = """
                SELECT
                    training_session_id,
                    COUNT(*) AS window_count,
                    SUM(sample_count) AS sample_count,
                    AVG(avg_input_quality_score) AS avg_input_quality_score,
                    AVG(avg_blur_score) AS avg_blur_score,
                    AVG(avg_occlusion_score) AS avg_occlusion_score,
                    AVG(face_present_score) AS avg_face_present_score,
                    AVG(engagement_score) AS avg_engagement_score
                FROM public.training_session_attention_windows
                WHERE training_session_id IN (:trainingSessionIds)
                GROUP BY training_session_id
                """;

        try {
            Map<Long, AttentionWindowQualityRecord> qualitiesBySession = new LinkedHashMap<>();
            jdbcTemplate.query(
                    sql,
                    new MapSqlParameterSource("trainingSessionIds", trainingSessionIds),
                    rs -> {
                        int windowCount = rs.getInt("window_count");
                        if (windowCount <= 0) {
                            return;
                        }
                        qualitiesBySession.put(
                                rs.getLong("training_session_id"),
                                new AttentionWindowQualityRecord(
                                        windowCount,
                                        nullableInteger(rs, "sample_count"),
                                        nullableDouble(rs, "avg_input_quality_score"),
                                        nullableDouble(rs, "avg_blur_score"),
                                        nullableDouble(rs, "avg_occlusion_score"),
                                        nullableDouble(rs, "avg_face_present_score"),
                                        nullableDouble(rs, "avg_engagement_score")
                                )
                        );
                    }
            );
            return qualitiesBySession;
        } catch (DataAccessException ignored) {
            return Map.of();
        }
    }

    public List<GameMetricRecord> findRecentGameMetrics(long childId, int sessionLimit) {
        String sql = """
                WITH recent_sessions AS (
                    SELECT training_session_id
                    FROM public.training_sessions
                    WHERE child_id = :childId
                      AND (status = 'COMPLETED' OR is_completed = 1)
                    ORDER BY COALESCE(ended_at, started_at, created_at) DESC,
                             training_session_id DESC
                    LIMIT :sessionLimit
                )
                SELECT
                    tsg.domain_id,
                    gd.domain_code,
                    gd.name_ko AS domain_name,
                    pr.game_id,
                    g.game_code,
                    g.name_ko AS game_name,
                    COUNT(*) AS problem_count,
                    AVG(CASE WHEN pr.is_correct = 1 THEN 100.0 ELSE 0.0 END) AS accuracy,
                    AVG(pr.duration_ms) AS avg_duration_ms,
                    SUM(COALESCE(pr.answer_change_count, 0)) AS answer_change_count,
                    SUM(
                        CASE
                            WHEN pr.duration_ms IS NOT NULL
                                 AND pr.duration_ms <= 200
                                 AND pr.is_correct = 0
                                THEN 1
                            ELSE 0
                        END
                    ) AS too_fast_wrong_count
                FROM public.training_session_problem_results pr
                INNER JOIN recent_sessions rs
                    ON rs.training_session_id = pr.training_session_id
                INNER JOIN public.training_session_games tsg
                    ON tsg.session_game_id = pr.session_game_id
                LEFT JOIN public.games g
                    ON g.game_id = pr.game_id
                LEFT JOIN public.game_domains gd
                    ON gd.domain_id = tsg.domain_id
                WHERE COALESCE(pr.result_type, '') <> 'SPLIT_SOURCE'
                GROUP BY
                    tsg.domain_id,
                    gd.domain_code,
                    gd.name_ko,
                    pr.game_id,
                    g.game_code,
                    g.name_ko
                ORDER BY tsg.domain_id ASC, accuracy ASC NULLS LAST, pr.game_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("sessionLimit", sessionLimit),
                (rs, rowNum) -> new GameMetricRecord(
                        null,
                        nullableLong(rs, "domain_id"),
                        rs.getString("domain_code"),
                        rs.getString("domain_name"),
                        nullableLong(rs, "game_id"),
                        rs.getString("game_code"),
                        rs.getString("game_name"),
                        rs.getInt("problem_count"),
                        nullableDouble(rs, "accuracy"),
                        nullableDouble(rs, "avg_duration_ms"),
                        nullableInteger(rs, "answer_change_count"),
                        nullableInteger(rs, "too_fast_wrong_count"),
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        null
                )
        );
    }

    public List<ActiveGameRecord> findActiveGames() {
        String sql = """
                SELECT
                    g.domain_id,
                    gd.domain_code,
                    gd.name_ko AS domain_name,
                    g.game_id,
                    g.game_code,
                    g.name_ko AS game_name,
                    g.max_difficulty_level
                FROM public.games g
                LEFT JOIN public.game_domains gd
                    ON gd.domain_id = g.domain_id
                WHERE g.is_active = 1
                ORDER BY gd.sort_order ASC, g.sort_order ASC, g.game_id ASC
                """;

        return jdbcTemplate.query(sql, new MapSqlParameterSource(), (rs, rowNum) -> new ActiveGameRecord(
                nullableLong(rs, "domain_id"),
                rs.getString("domain_code"),
                rs.getString("domain_name"),
                nullableLong(rs, "game_id"),
                rs.getString("game_code"),
                rs.getString("game_name"),
                nullableInteger(rs, "max_difficulty_level")
        ));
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

    private Double nullableDouble(ResultSet rs, String column) throws SQLException {
        double value = rs.getDouble(column);
        return rs.wasNull() ? null : value;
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

    public record SessionRecord(
            Long trainingSessionId,
            Long childId,
            String childName,
            Integer childAge,
            LocalDateTime measuredAt,
            String status
    ) {
    }

    public record GameMetricRecord(
            Long sessionGameId,
            Long domainId,
            String domainCode,
            String domainName,
            Long gameId,
            String gameCode,
            String gameName,
            Integer problemCount,
            Double accuracy,
            Double avgDurationMs,
            Integer answerChangeCount,
            Integer tooFastWrongCount,
            Integer difficultyLevel,
            Integer correctCount,
            Integer wrongCount,
            Double avgFocusScore,
            Double focusedRatio,
            Double awayRatio,
            Double drowsyRatio
    ) {
    }

    public record AttentionSummaryRecord(
            Double avgEngagementScore,
            Double focusedRatio,
            Double wanderingRatio,
            Double drowsyRatio,
            Double awayRatio,
            Double avgEyeOpenScore,
            Double avgGazeCenterScore,
            Double avgFacePresentScore,
            Integer maxAwayDurationMs,
            Integer totalAwayDurationMs
    ) {
    }

    public record AttentionWindowQualityRecord(
            Integer windowCount,
            Integer sampleCount,
            Double avgInputQualityScore,
            Double avgBlurScore,
            Double avgOcclusionScore,
            Double avgFacePresentScore,
            Double avgEngagementScore
    ) {
    }

    public record ActiveGameRecord(
            Long domainId,
            String domainCode,
            String domainName,
            Long gameId,
            String gameCode,
            String gameName,
            Integer maxDifficultyLevel
    ) {
    }
}
