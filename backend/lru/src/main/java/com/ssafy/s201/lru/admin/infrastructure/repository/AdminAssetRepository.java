package com.ssafy.s201.lru.admin.infrastructure.repository;

import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetVersionRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetVersionResponse;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class AdminAssetRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public AdminAssetRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<AssetResponse> findAssets() {
        String sql = """
                SELECT asset_id, asset_type, current_version_id, status, created_by_admin_id, updated_by_admin_id
                FROM public.assets
                ORDER BY asset_id DESC
                """;

        return jdbcTemplate.query(sql, Map.of(), (rs, rowNum) -> new AssetResponse(
                rs.getLong("asset_id"),
                rs.getString("asset_type"),
                longObject(rs.getObject("current_version_id")),
                rs.getString("status"),
                longObject(rs.getObject("created_by_admin_id")),
                longObject(rs.getObject("updated_by_admin_id"))
        ));
    }

    public long insertAsset(AssetRequest request) {
        String sql;
        if (request.assetId() == null) {
            sql = """
                    INSERT INTO public.assets (
                        asset_type, current_version_id, status, created_by_admin_id, updated_by_admin_id
                    )
                    VALUES (:assetType, :currentVersionId, :status, :createdByAdminId, :updatedByAdminId)
                    """;
        } else {
            sql = """
                    INSERT INTO public.assets (
                        asset_id, asset_type, current_version_id, status, created_by_admin_id, updated_by_admin_id
                    )
                    VALUES (:assetId, :assetType, :currentVersionId, :status, :createdByAdminId, :updatedByAdminId)
                    """;
        }

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, assetParameters(request.assetId(), request), keyHolder, new String[]{"asset_id"});
        return keyHolder.getKey().longValue();
    }

    public void updateAsset(long assetId, AssetRequest request) {
        String sql = """
                UPDATE public.assets
                SET asset_type = :assetType,
                    current_version_id = :currentVersionId,
                    status = :status,
                    created_by_admin_id = :createdByAdminId,
                    updated_by_admin_id = :updatedByAdminId
                WHERE asset_id = :assetId
                """;
        int updated = jdbcTemplate.update(sql, assetParameters(assetId, request));
        if (updated == 0) {
            throw new IllegalArgumentException("Asset not found: " + assetId);
        }
    }

    public void deleteAsset(long assetId) {
        int updated = jdbcTemplate.update(
                "DELETE FROM public.assets WHERE asset_id = :assetId",
                new MapSqlParameterSource("assetId", assetId)
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Asset not found: " + assetId);
        }
    }

    public List<AssetVersionResponse> findVersions(Long assetId) {
        StringBuilder sql = new StringBuilder("""
                SELECT
                    asset_version_id, asset_id, version_no, storage_provider, bucket_name, object_key,
                    original_file_name, content_type, file_size_bytes, checksum_sha256, metadata,
                    upload_status, created_by_admin_id
                FROM public.asset_versions
                WHERE 1 = 1
                """);

        MapSqlParameterSource parameters = new MapSqlParameterSource();
        if (assetId != null) {
            sql.append(" AND asset_id = :assetId\n");
            parameters.addValue("assetId", assetId);
        }
        sql.append(" ORDER BY asset_id DESC, version_no DESC\n");

        return jdbcTemplate.query(sql.toString(), parameters, (rs, rowNum) ->
                new AssetVersionResponse(
                        rs.getLong("asset_version_id"),
                        rs.getLong("asset_id"),
                        rs.getInt("version_no"),
                        rs.getString("storage_provider"),
                        rs.getString("bucket_name"),
                        rs.getString("object_key"),
                        rs.getString("original_file_name"),
                        rs.getString("content_type"),
                        (Integer) rs.getObject("file_size_bytes"),
                        rs.getString("checksum_sha256"),
                        rs.getString("metadata"),
                        rs.getString("upload_status"),
                        longObject(rs.getObject("created_by_admin_id"))
                )
        );
    }

    public long insertVersion(AssetVersionRequest request) {
        String sql;
        if (request.assetVersionId() == null) {
            sql = """
                    INSERT INTO public.asset_versions (
                        asset_id, version_no, storage_provider, bucket_name, object_key, original_file_name,
                        content_type, file_size_bytes, checksum_sha256, metadata, upload_status, created_by_admin_id
                    )
                    VALUES (
                        :assetId, :versionNo, :storageProvider, :bucketName, :objectKey, :originalFileName,
                        :contentType, :fileSizeBytes, :checksumSha256, :metadata, :uploadStatus, :createdByAdminId
                    )
                    """;
        } else {
            sql = """
                    INSERT INTO public.asset_versions (
                        asset_version_id, asset_id, version_no, storage_provider, bucket_name, object_key, original_file_name,
                        content_type, file_size_bytes, checksum_sha256, metadata, upload_status, created_by_admin_id
                    )
                    VALUES (
                        :assetVersionId, :assetId, :versionNo, :storageProvider, :bucketName, :objectKey, :originalFileName,
                        :contentType, :fileSizeBytes, :checksumSha256, :metadata, :uploadStatus, :createdByAdminId
                    )
                    """;
        }

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, versionParameters(request.assetVersionId(), request), keyHolder, new String[]{"asset_version_id"});
        return keyHolder.getKey().longValue();
    }

    public int findNextVersionNo(long assetId) {
        String sql = """
                SELECT COALESCE(MAX(version_no), 0) + 1
                FROM public.asset_versions
                WHERE asset_id = :assetId
                """;

        Integer nextVersionNo = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("assetId", assetId),
                Integer.class
        );
        return nextVersionNo == null ? 1 : nextVersionNo;
    }

    public void updateCurrentVersion(long assetId, long assetVersionId) {
        String sql = """
                UPDATE public.assets
                SET current_version_id = :assetVersionId
                WHERE asset_id = :assetId
                """;
        int updated = jdbcTemplate.update(sql, new MapSqlParameterSource()
                .addValue("assetId", assetId)
                .addValue("assetVersionId", assetVersionId));
        if (updated == 0) {
            throw new IllegalArgumentException("Asset not found: " + assetId);
        }
    }

    public void insertProblemAssetBinding(long problemId, long assetId, String assetRole, String bindingConfig) {
        String sql = """
                INSERT INTO public.problem_assets (problem_id, asset_id, asset_role, binding_config)
                VALUES (:problemId, :assetId, :assetRole, CAST(:bindingConfig AS jsonb))
                """;
        jdbcTemplate.update(sql, new MapSqlParameterSource()
                .addValue("problemId", problemId)
                .addValue("assetId", assetId)
                .addValue("assetRole", assetRole)
                .addValue("bindingConfig", bindingConfig));
    }

    public void insertChoiceAssetBinding(long choiceId, long assetId, String assetRole, String bindingConfig) {
        String sql = """
                INSERT INTO public.choice_assets (choice_id, asset_id, asset_role, binding_config)
                VALUES (:choiceId, :assetId, :assetRole, CAST(:bindingConfig AS json))
                """;
        jdbcTemplate.update(sql, new MapSqlParameterSource()
                .addValue("choiceId", choiceId)
                .addValue("assetId", assetId)
                .addValue("assetRole", assetRole)
                .addValue("bindingConfig", bindingConfig));
    }

    public void updateVersion(long assetVersionId, AssetVersionRequest request) {
        String sql = """
                UPDATE public.asset_versions
                SET asset_id = :assetId,
                    version_no = :versionNo,
                    storage_provider = :storageProvider,
                    bucket_name = :bucketName,
                    object_key = :objectKey,
                    original_file_name = :originalFileName,
                    content_type = :contentType,
                    file_size_bytes = :fileSizeBytes,
                    checksum_sha256 = :checksumSha256,
                    metadata = :metadata,
                    upload_status = :uploadStatus,
                    created_by_admin_id = :createdByAdminId
                WHERE asset_version_id = :assetVersionId
                """;

        int updated = jdbcTemplate.update(sql, versionParameters(assetVersionId, request));
        if (updated == 0) {
            throw new IllegalArgumentException("Asset version not found: " + assetVersionId);
        }
    }

    public void deleteVersion(long assetVersionId) {
        int updated = jdbcTemplate.update(
                "DELETE FROM public.asset_versions WHERE asset_version_id = :assetVersionId",
                new MapSqlParameterSource("assetVersionId", assetVersionId)
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Asset version not found: " + assetVersionId);
        }
    }

    private MapSqlParameterSource assetParameters(Long assetId, AssetRequest request) {
        return new MapSqlParameterSource()
                .addValue("assetId", assetId)
                .addValue("assetType", request.assetType())
                .addValue("currentVersionId", request.currentVersionId())
                .addValue("status", request.status())
                .addValue("createdByAdminId", request.createdByAdminId())
                .addValue("updatedByAdminId", request.updatedByAdminId());
    }

    private MapSqlParameterSource versionParameters(Long assetVersionId, AssetVersionRequest request) {
        return new MapSqlParameterSource()
                .addValue("assetVersionId", assetVersionId)
                .addValue("assetId", request.assetId())
                .addValue("versionNo", request.versionNo())
                .addValue("storageProvider", request.storageProvider())
                .addValue("bucketName", request.bucketName())
                .addValue("objectKey", request.objectKey())
                .addValue("originalFileName", request.originalFileName())
                .addValue("contentType", request.contentType())
                .addValue("fileSizeBytes", request.fileSizeBytes())
                .addValue("checksumSha256", request.checksumSha256())
                .addValue("metadata", request.metadata())
                .addValue("uploadStatus", request.uploadStatus())
                .addValue("createdByAdminId", request.createdByAdminId());
    }

    private Long longObject(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        return null;
    }
}
