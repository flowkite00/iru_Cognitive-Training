package com.ssafy.s201.lru.aireport.infrastructure;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class AiReportLlmClient {

    public AiReportGenerationResult generate(JsonNode inputJson) {
        JsonNode session = inputJson.path("session_summary");
        JsonNode domains = inputJson.path("domain_summaries");
        int domainCount = domains.isArray() ? domains.size() : 0;
        int gameCount = inputJson.path("game_summaries").isArray()
                ? inputJson.path("game_summaries").size()
                : 0;

        String overallSummary = "완료된 훈련 세션을 기준으로 " + domainCount
                + "개 영역과 " + gameCount + "개 게임 결과를 종합했습니다.";
        String recommendation = "정답률, 반응 시간, 집중도 지표를 함께 보며 다음 훈련 난이도와 환경 개입 여부를 조정해 주세요.";

        List<AiDomainReportGenerationResult> domainReports = domains.isArray()
                ? domainsToReports(domains)
                : List.of();

        return new AiReportGenerationResult(
                overallSummary,
                List.of("완료 세션 데이터가 집계되었습니다.", "영역별 수행 지표를 비교할 수 있습니다."),
                List.of("일부 지표는 null일 수 있어 상담사의 해석이 필요합니다."),
                recommendation,
                domainReports,
                Map.of(
                        "mock", true,
                        "trainingSessionId", session.path("training_session_id").asText(null),
                        "domainCount", domainCount,
                        "gameCount", gameCount
                )
        );
    }

    public String modelProvider() {
        return "local";
    }

    public String modelName() {
        return "mock-ai-report-v1";
    }

    private List<AiDomainReportGenerationResult> domainsToReports(JsonNode domains) {
        java.util.ArrayList<AiDomainReportGenerationResult> reports = new java.util.ArrayList<>();
        for (JsonNode domain : domains) {
            String domainCode = domain.path("domain_code").asText("UNKNOWN");
            String domainName = domain.path("domain_name").asText(domainCode);
            String accuracy = domain.path("accuracy_rate").isMissingNode() || domain.path("accuracy_rate").isNull()
                    ? "데이터 없음"
                    : String.format("%.1f%%", domain.path("accuracy_rate").asDouble() * 100.0);
            String focus = domain.path("avg_engagement_score").isMissingNode()
                    || domain.path("avg_engagement_score").isNull()
                    ? "데이터 없음"
                    : String.format("%.1f점", domain.path("avg_engagement_score").asDouble());

            reports.add(new AiDomainReportGenerationResult(
                    domainCode,
                    domainName,
                    domainName + " 영역의 평균 정답률은 " + accuracy + ", 평균 집중도는 " + focus + "입니다.",
                    List.of("수행 지표가 집계되었습니다."),
                    List.of("세부 문제별 변동성을 추가 확인해 주세요."),
                    List.of("정답률과 집중도 지표를 함께 관찰하세요."),
                    domainName + " 영역은 반복 훈련 추이를 확인하며 난이도 조정을 검토해 주세요."
            ));
        }
        return reports;
    }

    public record AiReportGenerationResult(
            String overallSummary,
            List<String> overallStrengths,
            List<String> overallWeaknesses,
            String counselorRecommendation,
            List<AiDomainReportGenerationResult> domainReports,
            Object rawResponse
    ) {
    }

    public record AiDomainReportGenerationResult(
            String domainCode,
            String domainName,
            String domainSummary,
            List<String> strengthPoints,
            List<String> weaknessPoints,
            List<String> observedPatterns,
            String recommendation
    ) {
    }
}
