package com.ssafy.s201.lru.aireport.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiDomainReportResponse;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportBodyResponse;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportResponse;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportStatusResponse;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AiReportRepository {

    private static final TypeReference<List<String>> STRING_LIST_TYPE = new TypeReference<>() {
    };

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public AiReportRepository(NamedParameterJdbcTemplate jdbcTemplate, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public boolean existsTrainingSessionForCounselor(long trainingSessionId, long counselorId) {
        Boolean exists = jdbcTemplate.queryForObject(
                """
                        SELECT EXISTS (
                            SELECT 1
                            FROM public.training_sessions ts
                            INNER JOIN public.children c
                                ON c.child_id = ts.child_id
                            WHERE ts.training_session_id = :trainingSessionId
                              AND c.counselor_id = :counselorId
                        )
                        """,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("counselorId", counselorId),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public Optional<Map<String, Object>> findSessionSummary(long trainingSessionId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT * FROM public.v_ai_session_summary WHERE training_session_id = :trainingSessionId",
                new MapSqlParameterSource("trainingSessionId", trainingSessionId)
        );
        return rows.stream().findFirst();
    }

    public List<Map<String, Object>> findDomainSummaries(long trainingSessionId) {
        return jdbcTemplate.queryForList(
                """
                        SELECT *
                        FROM public.v_ai_domain_summary
                        WHERE training_session_id = :trainingSessionId
                        ORDER BY domain_id ASC
                        """,
                new MapSqlParameterSource("trainingSessionId", trainingSessionId)
        );
    }

    public List<Map<String, Object>> findGameSummaries(long trainingSessionId) {
        return jdbcTemplate.queryForList(
                """
                        SELECT *
                        FROM public.v_ai_game_summary
                        WHERE training_session_id = :trainingSessionId
                        ORDER BY game_order ASC, session_game_id ASC
                        """,
                new MapSqlParameterSource("trainingSessionId", trainingSessionId)
        );
    }

    public Optional<AiReportResponse> findLatestCompletedReport(long trainingSessionId) {
        return findReport(trainingSessionId, "COMPLETED");
    }

    public Optional<AiReportResponse> findCompletedReport(
            long trainingSessionId,
            String reportVersion,
            String promptVersion
    ) {
        return findReport(trainingSessionId, "COMPLETED", reportVersion, promptVersion);
    }

    public Optional<AiReportRawRow> findCompletedRawReport(
            long trainingSessionId,
            String reportVersion,
            String promptVersion
    ) {
        String sql = """
                SELECT
                    ai_report_id,
                    training_session_id,
                    status,
                    report_version,
                    prompt_version,
                    model_provider,
                    model_name,
                    created_at,
                    raw_response_json::text AS raw_response_json
                FROM public.training_session_ai_reports
                WHERE training_session_id = :trainingSessionId
                  AND report_version = :reportVersion
                  AND prompt_version = :promptVersion
                  AND status = 'COMPLETED'
                ORDER BY created_at DESC, ai_report_id DESC
                LIMIT 1
                """;

        List<AiReportRawRow> reports = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("reportVersion", reportVersion)
                        .addValue("promptVersion", promptVersion),
                (rs, rowNum) -> new AiReportRawRow(
                        rs.getLong("ai_report_id"),
                        rs.getLong("training_session_id"),
                        rs.getString("status"),
                        rs.getString("report_version"),
                        rs.getString("prompt_version"),
                        rs.getString("model_provider"),
                        rs.getString("model_name"),
                        localDateTime(rs, "created_at"),
                        rs.getString("raw_response_json")
                )
        );
        return reports.stream().findFirst();
    }

    public Optional<AiReportStatusResponse> findLatestReportStatus(long trainingSessionId) {
        String sql = """
                SELECT training_session_id, status, error_message
                FROM public.training_session_ai_reports
                WHERE training_session_id = :trainingSessionId
                ORDER BY created_at DESC, ai_report_id DESC
                LIMIT 1
                """;

        List<AiReportStatusResponse> statuses = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("trainingSessionId", trainingSessionId),
                (rs, rowNum) -> new AiReportStatusResponse(
                        rs.getLong("training_session_id"),
                        rs.getString("status"),
                        rs.getString("error_message")
                )
        );
        return statuses.stream().findFirst();
    }

    public boolean existsCompletedReport(long trainingSessionId, String reportVersion, String promptVersion) {
        Boolean exists = jdbcTemplate.queryForObject(
                """
                        SELECT EXISTS (
                            SELECT 1
                            FROM public.training_session_ai_reports
                            WHERE training_session_id = :trainingSessionId
                              AND report_version = :reportVersion
                              AND prompt_version = :promptVersion
                              AND status = 'COMPLETED'
                        )
                        """,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("reportVersion", reportVersion)
                        .addValue("promptVersion", promptVersion),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public long insertAiInputSummary(
            long trainingSessionId,
            String inputJson,
            String inputHash,
            String reportVersion,
            String promptVersion
    ) {
        Long id = jdbcTemplate.queryForObject(
                """
                        INSERT INTO public.training_session_ai_input_summaries (
                            training_session_id,
                            input_json,
                            input_hash,
                            report_version,
                            prompt_version,
                            created_at
                        )
                        VALUES (
                            :trainingSessionId,
                            CAST(:inputJson AS jsonb),
                            :inputHash,
                            :reportVersion,
                            :promptVersion,
                            now()
                        )
                        ON CONFLICT (training_session_id, input_hash, report_version, prompt_version)
                        DO UPDATE SET input_json = EXCLUDED.input_json
                        RETURNING ai_input_summary_id
                        """,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("inputJson", inputJson)
                        .addValue("inputHash", inputHash)
                        .addValue("reportVersion", reportVersion)
                        .addValue("promptVersion", promptVersion),
                Long.class
        );
        if (id == null) {
            throw new IllegalStateException("Failed to insert AI input summary");
        }
        return id;
    }

    public long insertAiReportRunning(
            long trainingSessionId,
            long aiInputSummaryId,
            String reportVersion,
            String promptVersion,
            String modelProvider,
            String modelName
    ) {
        Long id = jdbcTemplate.queryForObject(
                """
                        INSERT INTO public.training_session_ai_reports (
                            training_session_id,
                            ai_input_summary_id,
                            status,
                            model_provider,
                            model_name,
                            report_version,
                            prompt_version,
                            created_at,
                            updated_at
                        )
                        VALUES (
                            :trainingSessionId,
                            :aiInputSummaryId,
                            'RUNNING',
                            :modelProvider,
                            :modelName,
                            :reportVersion,
                            :promptVersion,
                            now(),
                            now()
                        )
                        RETURNING ai_report_id
                        """,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("aiInputSummaryId", aiInputSummaryId)
                        .addValue("modelProvider", modelProvider)
                        .addValue("modelName", modelName)
                        .addValue("reportVersion", reportVersion)
                        .addValue("promptVersion", promptVersion),
                Long.class
        );
        if (id == null) {
            throw new IllegalStateException("Failed to insert AI report");
        }
        return id;
    }

    public void updateAiReportCompleted(
            long aiReportId,
            String overallSummary,
            Object overallStrengths,
            Object overallWeaknesses,
            String counselorRecommendation,
            String rawResponseJson
    ) {
        jdbcTemplate.update(
                """
                        UPDATE public.training_session_ai_reports
                        SET status = 'COMPLETED',
                            overall_summary = :overallSummary,
                            overall_strengths = CAST(:overallStrengths AS jsonb),
                            overall_weaknesses = CAST(:overallWeaknesses AS jsonb),
                            counselor_recommendation = :counselorRecommendation,
                            raw_response_json = CAST(:rawResponseJson AS jsonb),
                            error_message = NULL,
                            updated_at = now()
                        WHERE ai_report_id = :aiReportId
                        """,
                new MapSqlParameterSource()
                        .addValue("aiReportId", aiReportId)
                        .addValue("overallSummary", overallSummary)
                        .addValue("overallStrengths", writeJson(overallStrengths))
                        .addValue("overallWeaknesses", writeJson(overallWeaknesses))
                        .addValue("counselorRecommendation", counselorRecommendation)
                        .addValue("rawResponseJson", rawResponseJson)
        );
    }

    public void updateAiReportFailed(long aiReportId, String errorMessage) {
        jdbcTemplate.update(
                """
                        UPDATE public.training_session_ai_reports
                        SET status = 'FAILED',
                            error_message = :errorMessage,
                            updated_at = now()
                        WHERE ai_report_id = :aiReportId
                        """,
                new MapSqlParameterSource()
                        .addValue("aiReportId", aiReportId)
                        .addValue("errorMessage", errorMessage)
        );
    }

    public void updateAiReportModel(long aiReportId, String modelProvider, String modelName) {
        jdbcTemplate.update(
                """
                        UPDATE public.training_session_ai_reports
                        SET model_provider = :modelProvider,
                            model_name = :modelName,
                            updated_at = now()
                        WHERE ai_report_id = :aiReportId
                        """,
                new MapSqlParameterSource()
                        .addValue("aiReportId", aiReportId)
                        .addValue("modelProvider", modelProvider)
                        .addValue("modelName", modelName)
        );
    }

    public void insertAiDomainReports(
            long aiReportId,
            long trainingSessionId,
            List<AiDomainReportInsert> domainReports
    ) {
        String sql = """
                INSERT INTO public.training_session_ai_domain_reports (
                    ai_report_id,
                    training_session_id,
                    domain_id,
                    domain_code,
                    domain_name,
                    domain_summary,
                    strength_points,
                    weakness_points,
                    observed_patterns,
                    recommendation,
                    created_at
                )
                VALUES (
                    :aiReportId,
                    :trainingSessionId,
                    :domainId,
                    :domainCode,
                    :domainName,
                    :domainSummary,
                    CAST(:strengthPoints AS jsonb),
                    CAST(:weaknessPoints AS jsonb),
                    CAST(:observedPatterns AS jsonb),
                    :recommendation,
                    now()
                )
                ON CONFLICT (ai_report_id, domain_code) DO NOTHING
                """;

        jdbcTemplate.batchUpdate(
                sql,
                domainReports.stream()
                        .map(report -> new MapSqlParameterSource()
                                .addValue("aiReportId", aiReportId)
                                .addValue("trainingSessionId", trainingSessionId)
                                .addValue("domainId", report.domainId())
                                .addValue("domainCode", report.domainCode())
                                .addValue("domainName", report.domainName())
                                .addValue("domainSummary", report.domainSummary())
                                .addValue("strengthPoints", writeJson(report.strengthPoints()))
                                .addValue("weaknessPoints", writeJson(report.weaknessPoints()))
                                .addValue("observedPatterns", writeJson(report.observedPatterns()))
                                .addValue("recommendation", report.recommendation()))
                        .toArray(MapSqlParameterSource[]::new)
        );
    }

    public int replaceCompletedFallbackReport(
            long aiReportId,
            long aiInputSummaryId,
            String modelProvider,
            String modelName,
            String overallSummary,
            Object overallStrengths,
            Object overallWeaknesses,
            String counselorRecommendation,
            String rawResponseJson
    ) {
        return jdbcTemplate.update(
                """
                        UPDATE public.training_session_ai_reports
                        SET ai_input_summary_id = :aiInputSummaryId,
                            status = 'COMPLETED',
                            model_provider = :modelProvider,
                            model_name = :modelName,
                            overall_summary = :overallSummary,
                            overall_strengths = CAST(:overallStrengths AS jsonb),
                            overall_weaknesses = CAST(:overallWeaknesses AS jsonb),
                            counselor_recommendation = :counselorRecommendation,
                            raw_response_json = CAST(:rawResponseJson AS jsonb),
                            error_message = NULL,
                            updated_at = now()
                        WHERE ai_report_id = :aiReportId
                          AND status = 'COMPLETED'
                          AND COALESCE(raw_response_json ->> 'source', '') <> 'live_llm'
                        """,
                new MapSqlParameterSource()
                        .addValue("aiReportId", aiReportId)
                        .addValue("aiInputSummaryId", aiInputSummaryId)
                        .addValue("modelProvider", modelProvider)
                        .addValue("modelName", modelName)
                        .addValue("overallSummary", overallSummary)
                        .addValue("overallStrengths", writeJson(overallStrengths))
                        .addValue("overallWeaknesses", writeJson(overallWeaknesses))
                        .addValue("counselorRecommendation", counselorRecommendation)
                        .addValue("rawResponseJson", rawResponseJson)
        );
    }

    public Optional<AiReportResponse> findReportWithDomains(long trainingSessionId) {
        return findReport(trainingSessionId, null);
    }

    private Optional<AiReportResponse> findReport(long trainingSessionId, String status) {
        return findReport(trainingSessionId, status, null, null);
    }

    private Optional<AiReportResponse> findReport(
            long trainingSessionId,
            String status,
            String reportVersion,
            String promptVersion
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT
                    ai_report_id,
                    training_session_id,
                    status,
                    report_version,
                    prompt_version,
                    model_provider,
                    model_name,
                    created_at,
                    overall_summary,
                    overall_strengths::text AS overall_strengths,
                    overall_weaknesses::text AS overall_weaknesses,
                    counselor_recommendation
                FROM public.training_session_ai_reports
                WHERE training_session_id = :trainingSessionId
                """);
        MapSqlParameterSource params = new MapSqlParameterSource("trainingSessionId", trainingSessionId);
        if (status != null) {
            sql.append(" AND status = :status\n");
            params.addValue("status", status);
        }
        if (reportVersion != null) {
            sql.append(" AND report_version = :reportVersion\n");
            params.addValue("reportVersion", reportVersion);
        }
        if (promptVersion != null) {
            sql.append(" AND prompt_version = :promptVersion\n");
            params.addValue("promptVersion", promptVersion);
        }
        sql.append(" ORDER BY created_at DESC, ai_report_id DESC LIMIT 1\n");

        List<ReportRow> reports = jdbcTemplate.query(
                sql.toString(),
                params,
                (rs, rowNum) -> new ReportRow(
                        rs.getLong("ai_report_id"),
                        rs.getLong("training_session_id"),
                        rs.getString("status"),
                        rs.getString("report_version"),
                        rs.getString("prompt_version"),
                        rs.getString("model_provider"),
                        rs.getString("model_name"),
                        localDateTime(rs, "created_at"),
                        rs.getString("overall_summary"),
                        readStringList(rs.getString("overall_strengths")),
                        readStringList(rs.getString("overall_weaknesses")),
                        rs.getString("counselor_recommendation")
                )
        );

        if (reports.isEmpty()) {
            return Optional.empty();
        }

        ReportRow report = reports.get(0);
        return Optional.of(new AiReportResponse(
                report.trainingSessionId(),
                report.status(),
                report.reportVersion(),
                report.promptVersion(),
                report.modelProvider(),
                report.modelName(),
                report.createdAt(),
                new AiReportBodyResponse(
                        report.overallSummary(),
                        report.overallStrengths(),
                        report.overallWeaknesses(),
                        report.counselorRecommendation()
                ),
                findDomainReports(report.aiReportId())
        ));
    }

    private List<AiDomainReportResponse> findDomainReports(long aiReportId) {
        return jdbcTemplate.query(
                """
                        SELECT
                            domain_code,
                            domain_name,
                            domain_summary,
                            strength_points::text AS strength_points,
                            weakness_points::text AS weakness_points,
                            observed_patterns::text AS observed_patterns,
                            recommendation
                        FROM public.training_session_ai_domain_reports
                        WHERE ai_report_id = :aiReportId
                        ORDER BY domain_id ASC
                        """,
                new MapSqlParameterSource("aiReportId", aiReportId),
                (rs, rowNum) -> new AiDomainReportResponse(
                        rs.getString("domain_code"),
                        rs.getString("domain_name"),
                        rs.getString("domain_summary"),
                        readStringList(rs.getString("strength_points")),
                        readStringList(rs.getString("weakness_points")),
                        readStringList(rs.getString("observed_patterns")),
                        rs.getString("recommendation")
                )
        );
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException("Failed to write JSON", exception);
        }
    }

    private List<String> readStringList(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, STRING_LIST_TYPE);
        } catch (JsonProcessingException exception) {
            return List.of();
        }
    }

    private LocalDateTime localDateTime(ResultSet rs, String column) throws SQLException {
        Timestamp timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    public record AiDomainReportInsert(
            Long domainId,
            String domainCode,
            String domainName,
            String domainSummary,
            List<String> strengthPoints,
            List<String> weaknessPoints,
            List<String> observedPatterns,
            String recommendation
    ) {
    }

    public record AiReportRawRow(
            Long aiReportId,
            Long trainingSessionId,
            String status,
            String reportVersion,
            String promptVersion,
            String modelProvider,
            String modelName,
            LocalDateTime createdAt,
            String rawResponseJson
    ) {
    }

    private record ReportRow(
            Long aiReportId,
            Long trainingSessionId,
            String status,
            String reportVersion,
            String promptVersion,
            String modelProvider,
            String modelName,
            LocalDateTime createdAt,
            String overallSummary,
            List<String> overallStrengths,
            List<String> overallWeaknesses,
            String counselorRecommendation
    ) {
    }
}
