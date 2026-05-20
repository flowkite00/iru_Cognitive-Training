package com.ssafy.s201.lru.counselor.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantEvidenceResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantChatMessageResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

@Service
public class AiAssistantChatHistoryService {

    private static final Logger log = LoggerFactory.getLogger(AiAssistantChatHistoryService.class);
    private static final Duration CHAT_TTL = Duration.ofDays(3);
    private static final String KEY_PREFIX = "ai-assistant:chat";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public AiAssistantChatHistoryService(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper
    ) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    public void saveExchange(
            long counselorId,
            long childId,
            String question,
            String answer,
            List<AssistantEvidenceResponse> evidence,
            String source
    ) {
        if (!hasText(question) || !hasText(answer)) {
            return;
        }

        String key = chatKey(counselorId, childId);
        LocalDateTime now = LocalDateTime.now();
        try {
            List<String> messages = List.of(
                    objectMapper.writeValueAsString(new ChatMessage("user", question.trim(), now, List.of(), null)),
                    objectMapper.writeValueAsString(new ChatMessage(
                            "assistant",
                            answer.trim(),
                            LocalDateTime.now(),
                            evidence == null ? List.of() : evidence,
                            source
                    ))
            );
            redisTemplate.opsForList().rightPushAll(key, messages);
            redisTemplate.expire(key, CHAT_TTL);
        } catch (JsonProcessingException exception) {
            log.warn(
                    "Failed to serialize AI assistant chat history. counselorId={}, childId={}",
                    counselorId,
                    childId,
                    exception
            );
        } catch (RuntimeException exception) {
            log.warn(
                    "Failed to save AI assistant chat history to Redis. counselorId={}, childId={}",
                    counselorId,
                    childId,
                    exception
            );
        }
    }

    public List<AssistantChatMessageResponse> findMessages(long counselorId, long childId) {
        String key = chatKey(counselorId, childId);
        try {
            List<String> values = redisTemplate.opsForList().range(key, 0, -1);
            if (values == null || values.isEmpty()) {
                return List.of();
            }
            return values.stream()
                    .map(this::toResponse)
                    .filter(Objects::nonNull)
                    .toList();
        } catch (RuntimeException exception) {
            log.warn(
                    "Failed to load AI assistant chat history from Redis. counselorId={}, childId={}",
                    counselorId,
                    childId,
                    exception
            );
            return List.of();
        }
    }

    private String chatKey(long counselorId, long childId) {
        return KEY_PREFIX + ":" + counselorId + ":" + childId;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private AssistantChatMessageResponse toResponse(String value) {
        if (!hasText(value)) {
            return null;
        }
        try {
            ChatMessage message = objectMapper.readValue(value, ChatMessage.class);
            if (!hasText(message.role()) || !hasText(message.content())) {
                return null;
            }
            return new AssistantChatMessageResponse(
                    message.role(),
                    message.content(),
                    message.createdAt(),
                    message.evidence() == null ? List.of() : message.evidence(),
                    message.source()
            );
        } catch (JsonProcessingException exception) {
            log.warn("Failed to deserialize AI assistant chat message. value={}", value, exception);
            return null;
        }
    }

    public record ChatMessage(
            String role,
            String content,
            LocalDateTime createdAt,
            List<AssistantEvidenceResponse> evidence,
            String source
    ) {
    }
}
