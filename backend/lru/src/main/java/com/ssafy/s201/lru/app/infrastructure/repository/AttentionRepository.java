package com.ssafy.s201.lru.app.infrastructure.repository;

import com.ssafy.s201.lru.app.presentation.dto.AttentionBatchRequest;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class AttentionRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public AttentionRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public SaveResult saveBatch(String trainingSessionId, AttentionBatchRequest request) {
        int savedWindows = saveWindows(trainingSessionId, safeList(request.windows()));
        int savedSummaries = saveSummaries(trainingSessionId, safeList(request.summaries()));

        return new SaveResult(savedWindows, savedSummaries);
    }

    private int saveWindows(String trainingSessionId, List<Map<String, Object>> windows) {
        String sql = """
                INSERT INTO public.training_session_attention_windows (
                    training_session_id, session_game_id, problem_result_id, child_id,
                    domain_id, game_id, window_started_at, window_ended_at, window_ms,
                    avg_ear, smoothed_ear, baseline_ear, ear_ratio,
                    avg_gaze_deviation, gaze_center_ratio, face_detected_ratio,
                    low_ear_duration_ms, head_pose_away_duration_ms,
                    eye_open_score, gaze_center_score, face_present_score,
                    engagement_score, attention_state, scoring_version, model_version,
                    created_at, training_session_id2
                )
                VALUES (
                    :trainingSessionId, :sessionGameId, :problemResultId, :childId,
                    :domainId, :gameId, CAST(:windowStartedAt AS timestamp),
                    CAST(:windowEndedAt AS timestamp), :windowMs,
                    :avgEar, :smoothedEar, :baselineEar, :earRatio,
                    :avgGazeDeviation, :gazeCenterRatio, :faceDetectedRatio,
                    :lowEarDurationMs, :headPoseAwayDurationMs,
                    :eyeOpenScore, :gazeCenterScore, :facePresentScore,
                    :engagementScore, :attentionState, :scoringVersion, :modelVersion,
                    CAST(:createdAt AS timestamp), :trainingSessionId
                )
                """;

        int saved = 0;
        for (Map<String, Object> window : windows) {
            jdbcTemplate.update(sql, windowParameters(trainingSessionId, window));
            saved += 1;
        }
        return saved;
    }

    private int saveSummaries(String trainingSessionId, List<Map<String, Object>> summaries) {
        String sql = """
                INSERT INTO public.training_session_attention_summaries (
                    training_session_id, session_game_id, problem_result_id, child_id,
                    domain_id, game_id, scope_type, avg_engagement_score,
                    focused_ratio, wandering_ratio, drowsy_ratio, away_ratio,
                    avg_eye_open_score, avg_gaze_center_score, avg_face_present_score,
                    max_away_duration_ms, total_away_duration_ms,
                    calibration_ear, calibration_gaze_dev, created_at, updated_at
                )
                VALUES (
                    :trainingSessionId, :sessionGameId, :problemResultId, :childId,
                    :domainId, :gameId, :scopeType, :avgEngagementScore,
                    :focusedRatio, :wanderingRatio, :drowsyRatio, :awayRatio,
                    :avgEyeOpenScore, :avgGazeCenterScore, :avgFacePresentScore,
                    :maxAwayDurationMs, :totalAwayDurationMs,
                    :calibrationEar, :calibrationGazeDev,
                    CAST(:createdAt AS timestamp), CAST(:createdAt AS timestamp)
                )
                """;

        int saved = 0;
        for (Map<String, Object> summary : summaries) {
            jdbcTemplate.update(sql, summaryParameters(trainingSessionId, summary));
            saved += 1;
        }
        return saved;
    }

    private MapSqlParameterSource windowParameters(
            String trainingSessionId,
            Map<String, Object> window
    ) {
        return baseParameters(trainingSessionId, window)
                .addValue("domainId", integer(window, "domain_id"))
                .addValue("gameId", integer(window, "game_id"))
                .addValue("windowStartedAt", text(window, "window_started_at"))
                .addValue("windowEndedAt", text(window, "window_ended_at"))
                .addValue("windowMs", integer(window, "window_ms"))
                .addValue("avgEar", decimal(window, "avg_ear"))
                .addValue("smoothedEar", decimal(window, "smoothed_ear"))
                .addValue("baselineEar", decimal(window, "baseline_ear"))
                .addValue("earRatio", decimal(window, "ear_ratio"))
                .addValue("avgGazeDeviation", decimal(window, "avg_gaze_deviation"))
                .addValue("gazeCenterRatio", decimal(window, "gaze_center_ratio"))
                .addValue("faceDetectedRatio", decimal(window, "face_detected_ratio"))
                .addValue("lowEarDurationMs", integer(window, "low_ear_duration_ms"))
                .addValue("headPoseAwayDurationMs", integer(window, "head_pose_away_duration_ms"))
                .addValue("eyeOpenScore", decimal(window, "eye_open_score"))
                .addValue("gazeCenterScore", decimal(window, "gaze_center_score"))
                .addValue("facePresentScore", decimal(window, "face_present_score"))
                .addValue("engagementScore", integer(window, "engagement_score"))
                .addValue("attentionState", text(window, "attention_state"))
                .addValue("scoringVersion", text(window, "scoring_version"))
                .addValue("modelVersion", text(window, "model_version"))
                .addValue("createdAt", text(window, "created_at"));
    }

    private MapSqlParameterSource summaryParameters(
            String trainingSessionId,
            Map<String, Object> summary
    ) {
        return baseParameters(trainingSessionId, summary)
                .addValue("domainId", integer(summary, "domain_id"))
                .addValue("gameId", integer(summary, "game_id"))
                .addValue("scopeType", text(summary, "scope_type"))
                .addValue("avgEngagementScore", decimal(summary, "avg_engagement_score"))
                .addValue("focusedRatio", decimal(summary, "focused_ratio"))
                .addValue("wanderingRatio", decimal(summary, "wandering_ratio"))
                .addValue("drowsyRatio", decimal(summary, "drowsy_ratio"))
                .addValue("awayRatio", decimal(summary, "away_ratio"))
                .addValue("avgEyeOpenScore", decimal(summary, "avg_eye_open_score"))
                .addValue("avgGazeCenterScore", decimal(summary, "avg_gaze_center_score"))
                .addValue("avgFacePresentScore", decimal(summary, "avg_face_present_score"))
                .addValue("maxAwayDurationMs", integer(summary, "max_away_duration_ms"))
                .addValue("totalAwayDurationMs", integer(summary, "total_away_duration_ms"))
                .addValue("calibrationEar", decimal(summary, "calibration_ear"))
                .addValue("calibrationGazeDev", decimal(summary, "calibration_gaze_dev"))
                .addValue("createdAt", text(summary, "created_at"));
    }

    private MapSqlParameterSource baseParameters(
            String trainingSessionId,
            Map<String, Object> payload
    ) {
        return new MapSqlParameterSource()
                .addValue("trainingSessionId", integer(trainingSessionId))
                .addValue("sessionGameId", integer(payload, "session_game_id"))
                .addValue("problemResultId", integer(payload, "problem_result_id"))
                .addValue("childId", integer(payload, "child_id"));
    }

    private List<Map<String, Object>> safeList(List<Map<String, Object>> payloads) {
        return payloads == null ? List.of() : payloads;
    }

    private String text(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        return value == null ? null : String.valueOf(value);
    }

    private Integer integer(Map<String, Object> payload, String key) {
        return integer(payload.get(key));
    }

    private Integer integer(String value) {
        return integer((Object) value);
    }

    private Integer integer(Object value) {
        if (value instanceof Number number) {
            return number.intValue();
        }
        if (value instanceof String text && !text.isBlank()) {
            return Integer.valueOf(text);
        }
        return null;
    }

    private Double decimal(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        if (value instanceof Number number) {
            return number.doubleValue();
        }
        if (value instanceof String text && !text.isBlank()) {
            return Double.valueOf(text);
        }
        return null;
    }

    public record SaveResult(int savedWindows, int savedSummaries) {
    }
}
