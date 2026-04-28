package com.ssafy.s201.lru.admin.presentation.dto;

import java.util.List;

public final class AdminDtos {

    private AdminDtos() {
    }

    public record DomainResponse(
            Long domainId,
            String domainCode,
            String nameKo,
            Integer sortOrder
    ) {
    }

    public record DomainRequest(
            Long domainId,
            String domainCode,
            String nameKo,
            Integer sortOrder
    ) {
    }

    public record GameRequest(
            Long gameId,
            Long domainId,
            String gameCode,
            String nameKo,
            String problemModel,
            Integer maxDifficultyLevel,
            Object problemCount,
            Object gameConfig,
            Integer isActive,
            Integer sortOrder
    ) {
    }

    public record GameResponse(
            Long gameId,
            Long domainId,
            String domainCode,
            String domainNameKo,
            String gameCode,
            String nameKo,
            String problemModel,
            Integer maxDifficultyLevel,
            Object problemCount,
            Object gameConfig,
            Integer isActive,
            Integer sortOrder
    ) {
    }

    public record ProblemRequest(
            Long gameId,
            String title,
            Integer difficultyLevel,
            String stemText,
            String questionText,
            String instructionText,
            Integer timeLimitSeconds,
            Integer maxAttempts,
            Integer shuffleEnabled,
            Integer audioEnabled,
            Object contentConfig,
            Object ruleConfig,
            String status,
            Long createdByAdminId,
            Long updatedByAdminId,
            List<ChoiceRequest> choices,
            List<ProblemAssetRequest> assets
    ) {
    }

    public record ProblemListResponse(
            Long problemId,
            Long gameId,
            String gameNameKo,
            String title,
            Integer difficultyLevel,
            String status
    ) {
    }

    public record ProblemDetailResponse(
            Long problemId,
            Long gameId,
            String gameNameKo,
            String title,
            Integer difficultyLevel,
            String stemText,
            String questionText,
            String instructionText,
            Integer timeLimitSeconds,
            Integer maxAttempts,
            Integer shuffleEnabled,
            Integer audioEnabled,
            Object contentConfig,
            Object ruleConfig,
            String status,
            Long createdByAdminId,
            Long updatedByAdminId,
            List<ChoiceResponse> choices,
            List<ProblemAssetResponse> assets
    ) {
    }

    public record ChoiceRequest(
            Long choiceId,
            Integer choiceNo,
            String choiceText,
            Integer isCorrect,
            Object choiceConfig,
            List<ChoiceAssetRequest> assets
    ) {
    }

    public record ChoiceResponse(
            Long choiceId,
            Long problemId,
            Integer choiceNo,
            String choiceText,
            Integer isCorrect,
            Object choiceConfig,
            List<ChoiceAssetResponse> assets
    ) {
    }

    public record ProblemAssetRequest(
            Long problemAssetId,
            Long assetId,
            String assetRole,
            Object bindingConfig
    ) {
    }

    public record ProblemAssetResponse(
            Long problemAssetId,
            Long problemId,
            Long assetId,
            String assetType,
            String assetRole,
            Object bindingConfig,
            String objectKey
    ) {
    }

    public record ChoiceAssetRequest(
            Long choiceAssetId,
            Long assetId,
            String assetRole,
            Object bindingConfig
    ) {
    }

    public record ChoiceAssetResponse(
            Long choiceAssetId,
            Long choiceId,
            Long assetId,
            String assetType,
            String assetRole,
            Object bindingConfig,
            String objectKey
    ) {
    }

    public record AssetRequest(
            Long assetId,
            String assetType,
            Long currentVersionId,
            String status,
            Long createdByAdminId,
            Long updatedByAdminId
    ) {
    }

    public record AssetResponse(
            Long assetId,
            String assetType,
            Long currentVersionId,
            String status,
            Long createdByAdminId,
            Long updatedByAdminId
    ) {
    }

    public record AssetVersionRequest(
            Long assetVersionId,
            Long assetId,
            Integer versionNo,
            String storageProvider,
            String bucketName,
            String objectKey,
            String originalFileName,
            String contentType,
            Integer fileSizeBytes,
            String checksumSha256,
            String metadata,
            String uploadStatus,
            Long createdByAdminId
    ) {
    }

    public record AssetVersionResponse(
            Long assetVersionId,
            Long assetId,
            Integer versionNo,
            String storageProvider,
            String bucketName,
            String objectKey,
            String originalFileName,
            String contentType,
            Integer fileSizeBytes,
            String checksumSha256,
            String metadata,
            String uploadStatus,
            Long createdByAdminId
    ) {
    }

    public record AssetUploadResponse(
            Long assetId,
            Long assetVersionId,
            Integer versionNo,
            String bucketName,
            String objectKey,
            String publicUrl,
            String originalFileName,
            String contentType,
            Integer fileSizeBytes,
            String uploadStatus
    ) {
    }
}
