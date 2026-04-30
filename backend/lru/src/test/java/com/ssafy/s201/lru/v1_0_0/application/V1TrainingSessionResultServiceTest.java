package com.ssafy.s201.lru.v1_0_0.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionResultRepository;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionResultRepository.V1ProblemResultRow;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsRequest.V1ProblemResult;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class V1TrainingSessionResultServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    @Test
    void generatedGameResultsAreStoredAsSingleGameResultRow() throws Exception {
        FakeResultRepository repository = new FakeResultRepository();
        V1TrainingSessionResultService service = new V1TrainingSessionResultService(repository, objectMapper);

        V1SaveGameResultsRequest request = new V1SaveGameResultsRequest(
                4L,
                List.of(
                        result(1, true, "{\"stimulus\":\"A\",\"isTarget\":false,\"difficultyLevel\":1}"),
                        result(2, false, "{\"stimulus\":\"B\",\"isTarget\":true,\"difficultyLevel\":1}")
                )
        );

        service.saveGameResults(10L, 20L, request);

        assertEquals(1, repository.insertedRows.size());
        V1ProblemResultRow row = repository.insertedRows.get(0);
        assertEquals(10L, row.trainingSessionId());
        assertEquals(20L, row.sessionGameId());
        assertEquals(4L, row.gameId());
        assertEquals(242L, row.problemId());
        assertEquals("GAME_RESULT", row.resultType());
        assertEquals(1, row.orderNo());
        assertEquals(0, row.isCorrect());

        JsonNode resultPayload = objectMapper.readTree(row.resultPayload());
        assertEquals(2, resultPayload.path("summary").path("totalTrials").asInt());
        assertEquals(1, resultPayload.path("summary").path("correctCount").asInt());
        assertEquals(2, resultPayload.path("trials").size());

        JsonNode presentedPayload = objectMapper.readTree(row.presentedPayload());
        assertEquals(2, presentedPayload.path("trials").size());
        assertNotNull(repository.completedSessionGame);
    }

    @Test
    void databaseBackedGameResultsKeepOneRowPerProblem() {
        FakeResultRepository repository = new FakeResultRepository();
        V1TrainingSessionResultService service = new V1TrainingSessionResultService(repository, objectMapper);

        V1SaveGameResultsRequest request = new V1SaveGameResultsRequest(
                9L,
                List.of(
                        result(1, true, "{\"question\":\"first\"}"),
                        result(2, true, "{\"question\":\"second\"}")
                )
        );

        service.saveGameResults(11L, 21L, request);

        assertEquals(2, repository.insertedRows.size());
        assertEquals("TRIAL", repository.insertedRows.get(0).resultType());
        assertEquals("TRIAL", repository.insertedRows.get(1).resultType());
    }

    private V1ProblemResult result(int orderNo, boolean correct, String presentedPayload) {
        return new V1ProblemResult(
                orderNo,
                null,
                null,
                correct,
                LocalDateTime.parse("2026-04-28T10:00:00"),
                LocalDateTime.parse("2026-04-28T10:00:01"),
                1000,
                0,
                presentedPayload,
                null,
                java.util.Map.of("reactionTimeMs", 500)
        );
    }

    private static class FakeResultRepository extends V1TrainingSessionResultRepository {
        private final List<V1ProblemResultRow> insertedRows = new ArrayList<>();
        private String completedSessionGame;

        FakeResultRepository() {
            super(null);
        }

        @Override
        public void insertProblemResults(List<V1ProblemResultRow> rows) {
            insertedRows.addAll(rows);
        }

        @Override
        public void markSessionGameCompleted(long trainingSessionId, long sessionGameId) {
            completedSessionGame = trainingSessionId + ":" + sessionGameId;
        }

        @Override
        public Optional<Long> findProblemIdByGameAndDifficulty(long gameId, int difficultyLevel) {
            if (gameId == 4L && difficultyLevel == 1) {
                return Optional.of(242L);
            }
            return Optional.empty();
        }
    }
}
