package com.ssafy.s201.lru.app.domain.game.digitspan;

import com.ssafy.s201.lru.app.application.GameAssetUrlService;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

@Service
public class DigitSpanAudioService {

    private static final Map<Integer, String> KOREAN_DIGITS = Map.of(
            1, "일",
            2, "이",
            3, "삼",
            4, "사",
            5, "오",
            6, "육",
            7, "칠",
            8, "팔",
            9, "구"
    );

    private final S3Client s3Client;
    private final GameAssetUrlService gameAssetUrlService;
    private final HttpClient httpClient;
    private final String bucketName;
    private final String ttsUrl;
    private final String gmsKey;
    private final String model;
    private final String voice;
    private final double speed;
    private final String instructions;

    public DigitSpanAudioService(
            S3Client s3Client,
            GameAssetUrlService gameAssetUrlService,
            @Value("${aws.s3.bucket}") String bucketName,
            @Value("${gms.tts.url}") String ttsUrl,
            @Value("${gms.key:}") String gmsKey,
            @Value("${gms.tts.model:gpt-4o-mini-tts}") String model,
            @Value("${gms.tts.voice:sage}") String voice,
            @Value("${gms.tts.speed:0.8}") double speed,
            @Value("${gms.tts.instructions}") String instructions
    ) {
        this.s3Client = s3Client;
        this.gameAssetUrlService = gameAssetUrlService;
        this.bucketName = bucketName;
        this.ttsUrl = ttsUrl;
        this.gmsKey = gmsKey;
        this.model = model;
        this.voice = voice;
        this.speed = speed;
        this.instructions = instructions;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public String getOrCreateAudioUrl(List<Integer> digitSequence) {
        String objectKey = objectKey(digitSequence);
        if (!exists(objectKey)) {
            upload(objectKey, createSpeech(digitSequence));
        }
        return gameAssetUrlService.getImageUrl(bucketName, objectKey);
    }

    private boolean exists(String objectKey) {
        try {
            s3Client.headObject(HeadObjectRequest.builder()
                    .bucket(bucketName)
                    .key(objectKey)
                    .build());
            return true;
        } catch (NoSuchKeyException exception) {
            return false;
        } catch (S3Exception exception) {
            if (exception.statusCode() == 404) {
                return false;
            }
            throw exception;
        }
    }

    private byte[] createSpeech(List<Integer> digitSequence) {
        if (gmsKey == null || gmsKey.isBlank()) {
            throw new IllegalStateException("GMS_KEY is required to generate digit span audio");
        }

        HttpRequest request = HttpRequest.newBuilder(URI.create(ttsUrl))
                .timeout(Duration.ofSeconds(60))
                .header("Content-Type", "application/json; charset=utf-8")
                .header("Authorization", "Bearer " + gmsKey)
                .POST(HttpRequest.BodyPublishers.ofString(ttsRequestBody(digitSequence)))
                .build();
        try {
            HttpResponse<byte[]> response = httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("TTS request failed with status: " + response.statusCode());
            }
            return response.body();
        } catch (IOException exception) {
            throw new IllegalStateException("Failed to call TTS API", exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while calling TTS API", exception);
        }
    }

    private void upload(String objectKey, byte[] bytes) {
        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(bucketName)
                        .key(objectKey)
                        .contentType("audio/mpeg")
                        .contentLength((long) bytes.length)
                        .build(),
                RequestBody.fromBytes(bytes)
        );
    }

    private String ttsRequestBody(List<Integer> digitSequence) {
        return """
                {"model":"%s","input":"%s","voice":"%s","response_format":"mp3","speed":%s,"instructions":"%s"}
                """.formatted(
                jsonText(model),
                jsonText(ttsInput(digitSequence)),
                jsonText(voice),
                Double.toString(speed),
                jsonText(instructions)
        ).trim();
    }

    private String ttsInput(List<Integer> digitSequence) {
        return digitSequence.stream()
                .map(number -> KOREAN_DIGITS.getOrDefault(number, String.valueOf(number)))
                .collect(Collectors.joining(". ", "", "."));
    }

    private String objectKey(List<Integer> digitSequence) {
        String sequence = digitSequence.stream()
                .map(String::valueOf)
                .collect(Collectors.joining("-"));
        String speedPath = Double.toString(speed).replace(".", "_");
        return "assets/memory/digit_span/audio/ko/speed_%s/%s.mp3".formatted(speedPath, sequence);
    }

    private String jsonText(String value) {
        return value == null ? "" : value
                .replace("\\", "\\\\")
                .replace("\"", "\\\"");
    }
}
