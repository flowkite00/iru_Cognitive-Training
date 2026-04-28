package com.ssafy.s201.lru.app.infrastructure.repository;

import java.util.Collections;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class GameAssetRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public GameAssetRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<ProblemAssetRecord> findProblemAssets(List<Long> problemIds, List<String> roles) {
        if (problemIds == null || problemIds.isEmpty()) {
            return Collections.emptyList();
        }

        String sql = """
                SELECT
                    pa.problem_id,
                    pa.asset_id,
                    pa.asset_role,
                    av.bucket_name,
                    av.object_key
                FROM public.problem_assets pa
                JOIN public.assets a
                  ON a.asset_id = pa.asset_id
                JOIN public.asset_versions av
                  ON av.asset_version_id = a.current_version_id
                WHERE pa.problem_id IN (:problemIds)
                  AND (:rolesEmpty = true OR pa.asset_role IN (:roles))
                  AND a.status = 'ACTIVE'
                  AND av.upload_status = 'UPLOADED'
                ORDER BY pa.problem_id ASC, pa.asset_role ASC, pa.asset_id DESC
                """;

        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("problemIds", problemIds)
                .addValue("roles", roles == null ? List.of() : roles)
                .addValue("rolesEmpty", roles == null || roles.isEmpty());

        return jdbcTemplate.query(sql, parameters, (rs, rowNum) -> new ProblemAssetRecord(
                rs.getLong("problem_id"),
                rs.getLong("asset_id"),
                rs.getString("asset_role"),
                rs.getString("bucket_name"),
                rs.getString("object_key")
        ));
    }

    public List<ChoiceAssetRecord> findChoiceAssets(List<Long> choiceIds, List<String> roles) {
        if (choiceIds == null || choiceIds.isEmpty()) {
            return Collections.emptyList();
        }

        String sql = """
                SELECT
                    ca.choice_id,
                    ca.asset_id,
                    ca.asset_role,
                    av.bucket_name,
                    av.object_key
                FROM public.choice_assets ca
                JOIN public.assets a
                  ON a.asset_id = ca.asset_id
                JOIN public.asset_versions av
                  ON av.asset_version_id = a.current_version_id
                WHERE ca.choice_id IN (:choiceIds)
                  AND (:rolesEmpty = true OR ca.asset_role IN (:roles))
                  AND a.status = 'ACTIVE'
                  AND av.upload_status = 'UPLOADED'
                ORDER BY ca.choice_id ASC, ca.asset_role ASC, ca.asset_id DESC
                """;

        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("choiceIds", choiceIds)
                .addValue("roles", roles == null ? List.of() : roles)
                .addValue("rolesEmpty", roles == null || roles.isEmpty());

        return jdbcTemplate.query(sql, parameters, (rs, rowNum) -> new ChoiceAssetRecord(
                rs.getLong("choice_id"),
                rs.getLong("asset_id"),
                rs.getString("asset_role"),
                rs.getString("bucket_name"),
                rs.getString("object_key")
        ));
    }

    public record ProblemAssetRecord(
            Long problemId,
            Long assetId,
            String assetRole,
            String bucketName,
            String objectKey
    ) {
    }

    public record ChoiceAssetRecord(
            Long choiceId,
            Long assetId,
            String assetRole,
            String bucketName,
            String objectKey
    ) {
    }
}
