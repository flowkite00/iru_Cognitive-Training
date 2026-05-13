package com.ssafy.s201.lru.app.application;

import com.ssafy.s201.lru.app.domain.GameDefinition;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillSource;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularySource;
import com.ssafy.s201.lru.app.exception.AppErrorCode;
import com.ssafy.s201.lru.app.infrastructure.repository.AppTrainingSessionRepository;
import com.ssafy.s201.lru.app.infrastructure.repository.AppTrainingSessionRepository.SerialChildRecord;
import com.ssafy.s201.lru.app.infrastructure.repository.AppTrainingSessionRepository.SerialType;
import com.ssafy.s201.lru.app.infrastructure.repository.AppTrainingSessionRepository.SessionGameRecord;
import com.ssafy.s201.lru.app.infrastructure.repository.AppTrainingSessionRepository.TemporarySerialRecord;
import com.ssafy.s201.lru.app.infrastructure.repository.AppTrainingSessionRepository.TrainingAssignmentItemRecord;
import com.ssafy.s201.lru.app.infrastructure.repository.AppTrainingSessionRepository.TrainingAssignmentRecord;
import com.ssafy.s201.lru.app.presentation.dto.AssignedTrainingGame;
import com.ssafy.s201.lru.app.presentation.dto.CreateTrainingSessionRequest;
import com.ssafy.s201.lru.app.presentation.dto.SelectedGame;
import com.ssafy.s201.lru.app.presentation.dto.StartTrainingSessionRequest;
import com.ssafy.s201.lru.app.presentation.dto.StartTrainingSessionResponse;
import com.ssafy.s201.lru.app.presentation.dto.ValidateSerialRequest;
import com.ssafy.s201.lru.app.presentation.dto.ValidateSerialResponse;
import com.ssafy.s201.lru.global.exception.BusinessException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AppTrainingSessionService {

    private static final String EXECUTION_MODE_HOME = "HOME";
    private static final String EXECUTION_MODE_CENTER = "CENTER";

    private final AppTrainingSessionRepository repository;
    private final GameDefinitionService gameDefinitionService;
    private final GameDefinitionConfigMapper gameDefinitionConfigMapper;
    private final TrainingGameAssembler trainingGameAssembler;

    public AppTrainingSessionService(
            AppTrainingSessionRepository repository,
            GameDefinitionService gameDefinitionService,
            GameDefinitionConfigMapper gameDefinitionConfigMapper,
            TrainingGameAssembler trainingGameAssembler
    ) {
        this.repository = repository;
        this.gameDefinitionService = gameDefinitionService;
        this.gameDefinitionConfigMapper = gameDefinitionConfigMapper;
        this.trainingGameAssembler = trainingGameAssembler;
    }

    @Transactional
    public StartTrainingSessionResponse startTrainingSession(
            StartTrainingSessionRequest request,
            List<ReasoningSpeechSource> reasoningSpeechSources,
            List<VocabularySource> vocabularySources,
            List<SocialSkillSource> socialSkillSources
    ) {
        PreparedAssignment prepared = prepareAssignmentFromSerial(request == null ? null : request.serialCode());
        return createTrainingSessionInternal(
                prepared.assignment(),
                prepared.assignmentItems(),
                reasoningSpeechSources,
                vocabularySources,
                socialSkillSources
        );
    }

    @Transactional(readOnly = true)
    public ValidateSerialResponse validateSerial(
            ValidateSerialRequest request
    ) {
        PreparedAssignment prepared = prepareAssignmentFromSerial(request == null ? null : request.serialCode());

        return new ValidateSerialResponse(
                "validated",
                prepared.serialChild().serialType().name(),
                prepared.assignment().childId(),
                prepared.assignment().trainingAssignmentId(),
                prepared.assignment().executionMode(),
                prepared.assignment().dueAt(),
                toAssignedGames(prepared.assignmentItems())
        );
    }

    @Transactional
    public StartTrainingSessionResponse createTrainingSession(
            CreateTrainingSessionRequest request,
            List<ReasoningSpeechSource> reasoningSpeechSources,
            List<VocabularySource> vocabularySources,
            List<SocialSkillSource> socialSkillSources
    ) {
        long childId = normalizeRequiredId(request == null ? null : request.childId(), "childId");
        long assignmentId = normalizeRequiredId(
                request == null ? null : request.trainingAssignmentId(),
                "trainingAssignmentId"
        );

        TrainingAssignmentRecord assignment = repository.findActiveAssignmentById(childId, assignmentId)
                .orElseThrow(() -> appException(
                        HttpStatus.NOT_FOUND,
                        AppErrorCode.NO_ACTIVE_TRAINING_ASSIGNMENT,
                        "No active training assignment exists",
                        List.of(childId, assignmentId)
                ));

        List<TrainingAssignmentItemRecord> assignmentItems = validateAssignmentItems(assignment.trainingAssignmentId());
        return createTrainingSessionInternal(
                assignment,
                assignmentItems,
                reasoningSpeechSources,
                vocabularySources,
                socialSkillSources
        );
    }

    private SerialChildRecord resolveSerial(String serialCode) {
        Optional<SerialChildRecord> primarySerial = repository.findChildByPrimarySerialCode(serialCode);
        if (primarySerial.isPresent()) {
            return primarySerial.get();
        }

        Optional<TemporarySerialRecord> temporarySerial = repository.findTemporarySerial(serialCode);
        if (temporarySerial.isEmpty()) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.INVALID_SERIAL_CODE,
                    "Serial code is invalid",
                    List.of(serialCode)
            );
        }

        TemporarySerialRecord record = temporarySerial.get();
        if (!record.isActive(LocalDateTime.now())) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.EXPIRED_TEMP_SERIAL,
                    "Temporary serial code is expired",
                    List.of(serialCode)
            );
        }

        return new SerialChildRecord(record.childId(), SerialType.TEMPORARY);
    }

    private TrainingAssignmentRecord findActiveAssignment(long childId, String executionMode) {
        Optional<TrainingAssignmentRecord> assignment = repository.findActiveAssignment(childId, executionMode);
        if (assignment.isPresent()) {
            return assignment.get();
        }
        if (repository.hasExpiredAssignment(childId, executionMode)) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.TRAINING_ASSIGNMENT_EXPIRED,
                    "Training assignment is expired",
                    List.of(childId, executionMode)
            );
        }
        throw appException(
                HttpStatus.NOT_FOUND,
                AppErrorCode.NO_ACTIVE_TRAINING_ASSIGNMENT,
                "No active training assignment exists",
                List.of(childId, executionMode)
        );
    }

    private PreparedAssignment prepareAssignmentFromSerial(String rawSerialCode) {
        String serialCode = normalizeSerialCode(rawSerialCode);
        SerialChildRecord serialChild = resolveSerial(serialCode);
        String executionMode = serialChild.serialType() == SerialType.TEMPORARY
                ? EXECUTION_MODE_HOME
                : EXECUTION_MODE_CENTER;
        TrainingAssignmentRecord assignment = findActiveAssignment(serialChild.childId(), executionMode);
        List<TrainingAssignmentItemRecord> assignmentItems = validateAssignmentItems(assignment.trainingAssignmentId());
        return new PreparedAssignment(serialChild, assignment, assignmentItems);
    }

    private List<TrainingAssignmentItemRecord> validateAssignmentItems(long assignmentId) {
        List<TrainingAssignmentItemRecord> assignmentItems = repository.findAssignmentItems(assignmentId);
        if (assignmentItems.isEmpty()) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.NO_ACTIVE_TRAINING_ASSIGNMENT,
                    "Training assignment has no games",
                    List.of(assignmentId)
            );
        }
        return assignmentItems;
    }

    private StartTrainingSessionResponse createTrainingSessionInternal(
            TrainingAssignmentRecord assignment,
            List<TrainingAssignmentItemRecord> assignmentItems,
            List<ReasoningSpeechSource> reasoningSpeechSources,
            List<VocabularySource> vocabularySources,
            List<SocialSkillSource> socialSkillSources
    ) {
        if (repository.hasActiveTrainingSession(assignment.trainingAssignmentId())) {
            throw appException(
                    HttpStatus.CONFLICT,
                    AppErrorCode.TRAINING_SESSION_ALREADY_EXISTS,
                    "Active training session already exists for this assignment",
                    List.of(assignment.trainingAssignmentId())
            );
        }

        List<TrainingGameAssembler.GameConfigSpec<?>> specs = buildSpecs(
                assignmentItems,
                reasoningSpeechSources,
                vocabularySources,
                socialSkillSources
        );
        long trainingSessionId = repository.insertStartedSession(
                assignment.trainingAssignmentId(),
                assignment.childId()
        );

        List<SelectedGame> selectedGames = trainingGameAssembler.assemble(specs);
        List<SelectedGame> gamesWithSessionPayload = new ArrayList<>();
        for (int index = 0; index < selectedGames.size(); index++) {
            TrainingAssignmentItemRecord item = assignmentItems.get(index);
            SelectedGame selectedGame = selectedGames.get(index);
            SessionGameRecord sessionGame = repository.insertSessionGame(trainingSessionId, item, index + 1);
            gamesWithSessionPayload.add(new SelectedGame(
                    selectedGame.gameId(),
                    selectedGame.gameType(),
                    selectedGame.payload(),
                    sessionGame.sessionGameId(),
                    sessionGame.domainId(),
                    sessionGame.gameOrder()
            ));
        }

        return new StartTrainingSessionResponse(
                "started",
                gamesWithSessionPayload,
                trainingSessionId,
                assignment.childId(),
                assignment.trainingAssignmentId()
        );
    }

    private List<TrainingGameAssembler.GameConfigSpec<?>> buildSpecs(
            List<TrainingAssignmentItemRecord> assignmentItems,
            List<ReasoningSpeechSource> reasoningSpeechSources,
            List<VocabularySource> vocabularySources,
            List<SocialSkillSource> socialSkillSources
    ) {
        Map<Long, GameDefinition> definitionsByGameId = gameDefinitionService.getActiveSupportedGames().stream()
                .collect(Collectors.toMap(GameDefinition::gameId, Function.identity()));

        List<GameDefinition> definitions = new ArrayList<>();
        Map<GameType, Integer> difficultyLevels = new LinkedHashMap<>();
        for (TrainingAssignmentItemRecord item : assignmentItems) {
            GameDefinition definition = definitionsByGameId.get(item.gameId());
            if (definition == null) {
                throw appException(
                        HttpStatus.BAD_REQUEST,
                        AppErrorCode.INVALID_GAME_RESULT_PAYLOAD,
                        "Assigned game is not active or supported",
                        List.of(item.gameId())
                );
            }
            Integer difficultyLevel = item.difficultyLevelSnapshot();
            if (difficultyLevel == null || difficultyLevel <= 0) {
                throw appException(
                        HttpStatus.BAD_REQUEST,
                        AppErrorCode.INVALID_GAME_RESULT_PAYLOAD,
                        "Assigned game difficulty is invalid",
                        List.of(item.assignmentItemId(), item.gameId(), difficultyLevel)
                );
            }
            definitions.add(definition);
            difficultyLevels.put(definition.gameType(), difficultyLevel);
        }

        return gameDefinitionConfigMapper.toSpecs(
                definitions,
                difficultyLevels,
                reasoningSpeechSources,
                vocabularySources,
                socialSkillSources
        );
    }

    private List<AssignedTrainingGame> toAssignedGames(List<TrainingAssignmentItemRecord> assignmentItems) {
        Map<Long, GameDefinition> definitionsByGameId = gameDefinitionService.getActiveSupportedGames().stream()
                .collect(Collectors.toMap(GameDefinition::gameId, Function.identity()));

        return assignmentItems.stream()
                .map(item -> {
                    GameDefinition definition = definitionsByGameId.get(item.gameId());
                    return new AssignedTrainingGame(
                            item.assignmentItemId(),
                            item.domainId(),
                            item.gameId(),
                            definition == null ? null : definition.gameType(),
                            item.difficultyLevelSnapshot()
                    );
                })
                .toList();
    }

    private String normalizeSerialCode(String serialCode) {
        if (serialCode == null || serialCode.isBlank()) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.INVALID_SERIAL_CODE,
                    "serialCode is required",
                    List.of()
            );
        }
        return serialCode.trim().toUpperCase(Locale.ROOT);
    }

    private long normalizeRequiredId(Long value, String field) {
        if (value == null || value <= 0) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.INVALID_GAME_RESULT_PAYLOAD,
                    field + " is required",
                    List.of(field, value)
            );
        }
        return value;
    }

    private BusinessException appException(
            HttpStatus status,
            AppErrorCode code,
            String message,
            List<Object> details
    ) {
        return new BusinessException(status, code.code(), message, details);
    }

    private record PreparedAssignment(
            SerialChildRecord serialChild,
            TrainingAssignmentRecord assignment,
            List<TrainingAssignmentItemRecord> assignmentItems
    ) {
    }
}
