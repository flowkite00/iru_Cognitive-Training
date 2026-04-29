package com.ssafy.s201.lru.app.domain.game.digitspan;

import com.ssafy.s201.lru.app.application.GameAssetUrlService;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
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

    private static final String DIGIT_AUDIO_RESOURCE_PATH = "audio/digitspan/numbers/ko/%d.m4a";
    private static final String OUTPUT_CONTENT_TYPE = "audio/mp4";
    private static final String OUTPUT_EXTENSION = "m4a";

    private final S3Client s3Client;
    private final GameAssetUrlService gameAssetUrlService;
    private final String bucketName;
    private final String ffmpegPath;
    private final int digitGapMs;

    public DigitSpanAudioService(
            S3Client s3Client,
            GameAssetUrlService gameAssetUrlService,
            @Value("${aws.s3.bucket}") String bucketName,
            @Value("${audio.ffmpeg.path:ffmpeg}") String ffmpegPath,
            @Value("${audio.digitspan.gap-ms:350}") int digitGapMs
    ) {
        this.s3Client = s3Client;
        this.gameAssetUrlService = gameAssetUrlService;
        this.bucketName = bucketName;
        this.ffmpegPath = ffmpegPath;
        this.digitGapMs = Math.max(0, digitGapMs);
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
        Path tempDirectory = createTempDirectory();
        try {
            List<Path> digitAudioFiles = copyDigitAudioFiles(digitSequence, tempDirectory);
            Path outputFile = tempDirectory.resolve("digit-span." + OUTPUT_EXTENSION);
            runFfmpeg(digitAudioFiles, outputFile);
            return Files.readAllBytes(outputFile);
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to create digit span audio", exception);
        } finally {
            deleteTempDirectory(tempDirectory);
        }
    }

    private void upload(String objectKey, byte[] bytes) {
        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(bucketName)
                        .key(objectKey)
                        .contentType(OUTPUT_CONTENT_TYPE)
                        .contentLength((long) bytes.length)
                        .build(),
                RequestBody.fromBytes(bytes)
        );
    }

    private Path createTempDirectory() {
        try {
            return Files.createTempDirectory("digit-span-audio-");
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to create digit span audio temp directory", exception);
        }
    }

    private List<Path> copyDigitAudioFiles(List<Integer> digitSequence, Path tempDirectory) throws IOException {
        List<Path> audioFiles = new ArrayList<>(digitSequence.size());
        for (int index = 0; index < digitSequence.size(); index++) {
            int digit = digitSequence.get(index);
            if (digit < 1 || digit > 9) {
                throw new IllegalArgumentException("digit must be between 1 and 9: " + digit);
            }

            Path targetFile = tempDirectory.resolve("%d_%d.%s".formatted(index, digit, OUTPUT_EXTENSION));
            copyResourceToFile(DIGIT_AUDIO_RESOURCE_PATH.formatted(digit), targetFile);
            audioFiles.add(targetFile);
        }
        return audioFiles;
    }

    private void copyResourceToFile(String resourcePath, Path targetFile) throws IOException {
        ClassLoader classLoader = Thread.currentThread().getContextClassLoader();
        try (InputStream inputStream = classLoader.getResourceAsStream(resourcePath)) {
            if (inputStream == null) {
                throw new IllegalStateException("Digit span audio resource not found: " + resourcePath);
            }
            Files.copy(inputStream, targetFile);
        }
    }

    private void runFfmpeg(List<Path> digitAudioFiles, Path outputFile) {
        List<String> command = new ArrayList<>();
        command.add(ffmpegPath);
        command.add("-y");

        int inputCount = 0;
        for (int index = 0; index < digitAudioFiles.size(); index++) {
            command.add("-i");
            command.add(digitAudioFiles.get(index).toString());
            inputCount++;

            if (digitGapMs > 0 && index < digitAudioFiles.size() - 1) {
                command.add("-f");
                command.add("lavfi");
                command.add("-t");
                command.add(Double.toString(digitGapMs / 1000.0));
                command.add("-i");
                command.add("anullsrc=channel_layout=stereo:sample_rate=44100");
                inputCount++;
            }
        }

        command.add("-filter_complex");
        command.add(concatFilter(inputCount));
        command.add("-map");
        command.add("[out]");
        command.add("-codec:a");
        command.add("aac");
        command.add("-b:a");
        command.add("128k");
        command.add(outputFile.toString());

        ProcessBuilder processBuilder = new ProcessBuilder(command);
        processBuilder.redirectErrorStream(true);
        try {
            Process process = processBuilder.start();
            String output = new String(process.getInputStream().readAllBytes());
            int exitCode = process.waitFor();
            if (exitCode != 0) {
                throw new IllegalStateException("FFmpeg failed with exit code %d: %s".formatted(exitCode, output));
            }
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to run FFmpeg. Check audio.ffmpeg.path.", exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while running FFmpeg", exception);
        }
    }

    private String concatFilter(int inputCount) {
        String normalizedInputs = java.util.stream.IntStream.range(0, inputCount)
                .mapToObj(index -> "[%d:a]aresample=44100,aformat=channel_layouts=stereo[a%d]"
                        .formatted(index, index))
                .collect(Collectors.joining(";"));
        String inputLabels = java.util.stream.IntStream.range(0, inputCount)
                .mapToObj(index -> "[a%d]".formatted(index))
                .collect(Collectors.joining());
        return "%s;%sconcat=n=%d:v=0:a=1[out]".formatted(normalizedInputs, inputLabels, inputCount);
    }

    private String objectKey(List<Integer> digitSequence) {
        String sequence = digitSequence.stream()
                .map(String::valueOf)
                .collect(Collectors.joining("-"));
        return "assets/memory/digit_span/audio/%s.%s".formatted(sequence, OUTPUT_EXTENSION);
    }

    private void deleteTempDirectory(Path tempDirectory) {
        try (var paths = Files.walk(tempDirectory)) {
            paths.sorted(Comparator.reverseOrder())
                    .forEach(path -> {
                        try {
                            Files.deleteIfExists(path);
                        } catch (IOException exception) {
                            throw new UncheckedIOException(exception);
                        }
                    });
        } catch (IOException | UncheckedIOException ignored) {
            // Temporary files should not block audio generation after the output has been created.
        }
    }
}
