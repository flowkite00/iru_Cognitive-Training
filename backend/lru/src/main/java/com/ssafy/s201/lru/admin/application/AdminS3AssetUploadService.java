package com.ssafy.s201.lru.admin.application;

import com.ssafy.s201.lru.admin.infrastructure.repository.AdminAssetRepository;
import com.ssafy.s201.lru.admin.infrastructure.repository.AdminGameRepository;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetUploadResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetVersionRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameResponse;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

@Service
public class AdminS3AssetUploadService {

    private final S3Client s3Client;
    private final AdminAssetRepository assetRepository;
    private final AdminGameRepository gameRepository;
    private final String bucketName;

    public AdminS3AssetUploadService(
            S3Client s3Client,
            AdminAssetRepository assetRepository,
            AdminGameRepository gameRepository,
            @Value("${aws.s3.bucket}") String bucketName
    ) {
        this.s3Client = s3Client;
        this.assetRepository = assetRepository;
        this.gameRepository = gameRepository;
        this.bucketName = bucketName;
    }

    @Transactional
    public AssetUploadResponse upload(
            MultipartFile file,
            Long assetId,
            String targetType,
            Long gameId,
            Long problemId,
            Long choiceId,
            String assetRole,
            String assetType,
            Long createdByAdminId
    ) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("file is required");
        }
        if (gameId == null) {
            throw new IllegalArgumentException("gameId is required");
        }
        if (assetRole == null || assetRole.isBlank()) {
            throw new IllegalArgumentException("assetRole is required");
        }

        UploadTarget uploadTarget = UploadTarget.from(targetType);
        validateTarget(uploadTarget, problemId, choiceId);

        long resolvedAssetId = assetId == null
                ? assetRepository.insertAsset(new AssetRequest(
                        null,
                        blankToDefault(assetType, "IMAGE"),
                        null,
                        "ACTIVE",
                        createdByAdminId,
                        createdByAdminId
                ))
                : assetId;
        int versionNo = assetRepository.findNextVersionNo(resolvedAssetId);
        byte[] bytes = fileBytes(file);
        String originalFileName = sanitizeFileName(file.getOriginalFilename());
        String contentType = blankToDefault(file.getContentType(), "application/octet-stream");
        String objectKey = buildObjectKey(
                gameRepository.findGame(gameId),
                uploadTarget,
                problemId,
                choiceId,
                assetRole,
                versionNo,
                originalFileName
        );
        String checksumSha256 = sha256(bytes);

        boolean uploaded = false;
        try {
            s3Client.putObject(
                    PutObjectRequest.builder()
                            .bucket(bucketName)
                            .key(objectKey)
                            .contentType(contentType)
                            .contentLength((long) bytes.length)
                            .build(),
                    RequestBody.fromBytes(bytes)
            );
            uploaded = true;

            long assetVersionId = assetRepository.insertVersion(new AssetVersionRequest(
                    null,
                    resolvedAssetId,
                    versionNo,
                    "S3",
                    bucketName,
                    objectKey,
                    originalFileName,
                    contentType,
                    bytes.length,
                    checksumSha256,
                    metadataJson(uploadTarget, gameId, problemId, choiceId, assetRole),
                    "UPLOADED",
                    createdByAdminId
            ));
            assetRepository.updateCurrentVersion(resolvedAssetId, assetVersionId);
            insertBinding(uploadTarget, resolvedAssetId, assetVersionId, problemId, choiceId, assetRole, objectKey);

            return new AssetUploadResponse(
                    resolvedAssetId,
                    assetVersionId,
                    versionNo,
                    bucketName,
                    objectKey,
                    publicUrl(objectKey),
                    originalFileName,
                    contentType,
                    bytes.length,
                    "UPLOADED"
            );
        } catch (RuntimeException exception) {
            if (uploaded) {
                s3Client.deleteObject(DeleteObjectRequest.builder()
                        .bucket(bucketName)
                        .key(objectKey)
                        .build());
            }
            throw exception;
        }
    }

    private void validateTarget(UploadTarget uploadTarget, Long problemId, Long choiceId) {
        if (uploadTarget == UploadTarget.PROBLEM && problemId == null) {
            throw new IllegalArgumentException("problemId is required for PROBLEM upload");
        }
        if (uploadTarget == UploadTarget.CHOICE && (problemId == null || choiceId == null)) {
            throw new IllegalArgumentException("problemId and choiceId are required for CHOICE upload");
        }
    }

    private void insertBinding(
            UploadTarget uploadTarget,
            long assetId,
            long assetVersionId,
            Long problemId,
            Long choiceId,
            String assetRole,
            String objectKey
    ) {
        String bindingConfig = """
                {"assetVersionId":%d,"bucketName":"%s","objectKey":"%s","publicUrl":"%s"}
                """.formatted(assetVersionId, bucketName, objectKey, publicUrl(objectKey)).trim();
        if (uploadTarget == UploadTarget.PROBLEM) {
            assetRepository.insertProblemAssetBinding(problemId, assetId, assetRole, bindingConfig);
        }
        if (uploadTarget == UploadTarget.CHOICE) {
            assetRepository.insertChoiceAssetBinding(choiceId, assetId, assetRole, bindingConfig);
        }
    }

    private String buildObjectKey(
            GameResponse game,
            UploadTarget uploadTarget,
            Long problemId,
            Long choiceId,
            String assetRole,
            int versionNo,
            String originalFileName
    ) {
        String domainCode = normalizePathPart(game.domainCode());
        String gameCode = normalizePathPart(game.gameCode());
        String role = normalizePathPart(assetRole);
        String uniqueFileName = UUID.randomUUID() + "_" + originalFileName;

        return switch (uploadTarget) {
            case PROBLEM -> "assets/%s/%s/problems/%d/%s/v%d/%s"
                    .formatted(domainCode, gameCode, problemId, role, versionNo, uniqueFileName);
            case CHOICE -> "assets/%s/%s/choices/%d/%d/%s/v%d/%s"
                    .formatted(domainCode, gameCode, problemId, choiceId, role, versionNo, uniqueFileName);
            case COMMON -> "assets/%s/%s/common/%s/v%d/%s"
                    .formatted(domainCode, gameCode, role, versionNo, uniqueFileName);
        };
    }

    private byte[] fileBytes(MultipartFile file) {
        if (file.getSize() > Integer.MAX_VALUE) {
            throw new IllegalArgumentException("file is too large");
        }
        try {
            return file.getBytes();
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to read uploaded file", exception);
        }
    }

    private String sha256(byte[] bytes) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(bytes));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }

    private String metadataJson(
            UploadTarget uploadTarget,
            Long gameId,
            Long problemId,
            Long choiceId,
            String assetRole
    ) {
        return """
                {"targetType":"%s","gameId":%d,"problemId":%s,"choiceId":%s,"assetRole":"%s"}
                """.formatted(
                uploadTarget.name(),
                gameId,
                problemId == null ? "null" : problemId,
                choiceId == null ? "null" : choiceId,
                jsonText(assetRole)
        ).trim();
    }

    private String publicUrl(String objectKey) {
        return "https://%s.s3.amazonaws.com/%s".formatted(bucketName, objectKey);
    }

    private String sanitizeFileName(String fileName) {
        String fallback = "asset.bin";
        String value = fileName == null || fileName.isBlank() ? fallback : fileName;
        return value.replace("\\", "_")
                .replace("/", "_")
                .replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private String normalizePathPart(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("S3 path value is blank");
        }
        return value.trim()
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9_-]+", "_")
                .replaceAll("_+", "_")
                .replaceAll("^_|_$", "");
    }

    private String blankToDefault(String value, String defaultValue) {
        return value == null || value.isBlank() ? defaultValue : value;
    }

    private String jsonText(String value) {
        return value == null ? "" : value
                .replace("\\", "\\\\")
                .replace("\"", "\\\"");
    }

    private enum UploadTarget {
        PROBLEM,
        CHOICE,
        COMMON;

        static UploadTarget from(String value) {
            if (value == null || value.isBlank()) {
                return COMMON;
            }
            return UploadTarget.valueOf(value.trim().toUpperCase(Locale.ROOT));
        }
    }
}
