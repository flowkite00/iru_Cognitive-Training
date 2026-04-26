package com.ssafy.s201.lru.admin.infrastructure.repository;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ChoiceAssetRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ChoiceAssetResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ChoiceRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ChoiceResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemAssetRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemAssetResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemDetailResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemListResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemRequest;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class AdminProblemRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public AdminProblemRepository(NamedParameterJdbcTemplate jdbcTemplate, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public List<ProblemListResponse> findProblems(Long gameId, String status) {
        StringBuilder sql = new StringBuilder("""
                SELECT p.problem_id, p.game_id, g.name_ko AS game_name_ko, p.title, p.difficulty_level, p.status
                FROM public.problems p
                JOIN public.games g ON g.game_id = p.game_id
                WHERE 1 = 1
                """);

        MapSqlParameterSource parameters = new MapSqlParameterSource();
        if (gameId != null) {
            sql.append(" AND p.game_id = :gameId\n");
            parameters.addValue("gameId", gameId);
        }
        String normalizedStatus = blankToNull(status);
        if (normalizedStatus != null) {
            sql.append(" AND p.status = :status\n");
            parameters.addValue("status", normalizedStatus);
        }
        sql.append(" ORDER BY p.problem_id DESC\n");

        return jdbcTemplate.query(sql.toString(), parameters, (rs, rowNum) -> new ProblemListResponse(
                rs.getLong("problem_id"),
                rs.getLong("game_id"),
                rs.getString("game_name_ko"),
                rs.getString("title"),
                rs.getInt("difficulty_level"),
                rs.getString("status")
        ));
    }

    public ProblemDetailResponse findProblem(long problemId) {
        String sql = """
                SELECT
                    p.problem_id,
                    p.game_id,
                    g.name_ko AS game_name_ko,
                    p.title,
                    p.difficulty_level,
                    p.stem_text,
                    p.question_text,
                    p.instruction_text,
                    p.time_limit_seconds,
                    p.max_attempts,
                    p.shuffle_enabled,
                    p.audio_enabled,
                    p.content_config::text AS content_config,
                    p.rule_config::text AS rule_config,
                    p.status,
                    p.created_by_admin_id,
                    p.updated_by_admin_id
                FROM public.problems p
                JOIN public.games g ON g.game_id = p.game_id
                WHERE p.problem_id = :problemId
                """;

        ProblemDetailResponse problem = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("problemId", problemId),
                (rs, rowNum) -> new ProblemDetailResponse(
                        rs.getLong("problem_id"),
                        rs.getLong("game_id"),
                        rs.getString("game_name_ko"),
                        rs.getString("title"),
                        rs.getInt("difficulty_level"),
                        rs.getString("stem_text"),
                        rs.getString("question_text"),
                        rs.getString("instruction_text"),
                        (Integer) rs.getObject("time_limit_seconds"),
                        (Integer) rs.getObject("max_attempts"),
                        (Integer) rs.getObject("shuffle_enabled"),
                        (Integer) rs.getObject("audio_enabled"),
                        readJson(rs.getString("content_config")),
                        readJson(rs.getString("rule_config")),
                        rs.getString("status"),
                        longObject(rs.getObject("created_by_admin_id")),
                        longObject(rs.getObject("updated_by_admin_id")),
                        List.of(),
                        List.of()
                )
        );

        if (problem == null) {
            throw new IllegalArgumentException("Problem not found: " + problemId);
        }

        List<ChoiceResponse> choices = findChoices(problemId);
        List<ProblemAssetResponse> assets = findProblemAssets(problemId);
        return new ProblemDetailResponse(
                problem.problemId(),
                problem.gameId(),
                problem.gameNameKo(),
                problem.title(),
                problem.difficultyLevel(),
                problem.stemText(),
                problem.questionText(),
                problem.instructionText(),
                problem.timeLimitSeconds(),
                problem.maxAttempts(),
                problem.shuffleEnabled(),
                problem.audioEnabled(),
                problem.contentConfig(),
                problem.ruleConfig(),
                problem.status(),
                problem.createdByAdminId(),
                problem.updatedByAdminId(),
                choices,
                assets
        );
    }

    public long insertProblem(ProblemRequest request) {
        String sql = """
                INSERT INTO public.problems (
                    game_id, title, difficulty_level, stem_text, question_text, instruction_text,
                    time_limit_seconds, max_attempts, shuffle_enabled, audio_enabled,
                    content_config, rule_config, status, created_by_admin_id, updated_by_admin_id
                )
                VALUES (
                    :gameId, :title, :difficultyLevel, :stemText, :questionText, :instructionText,
                    :timeLimitSeconds, :maxAttempts, :shuffleEnabled, :audioEnabled,
                    CAST(:contentConfig AS jsonb), CAST(:ruleConfig AS jsonb), :status,
                    :createdByAdminId, :updatedByAdminId
                )
                """;

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, problemParameters(0L, request), keyHolder, new String[]{"problem_id"});
        long problemId = keyHolder.getKey().longValue();
        replaceChildren(problemId, request);
        return problemId;
    }

    public void updateProblem(long problemId, ProblemRequest request) {
        String sql = """
                UPDATE public.problems
                SET
                    game_id = :gameId,
                    title = :title,
                    difficulty_level = :difficultyLevel,
                    stem_text = :stemText,
                    question_text = :questionText,
                    instruction_text = :instructionText,
                    time_limit_seconds = :timeLimitSeconds,
                    max_attempts = :maxAttempts,
                    shuffle_enabled = :shuffleEnabled,
                    audio_enabled = :audioEnabled,
                    content_config = CAST(:contentConfig AS jsonb),
                    rule_config = CAST(:ruleConfig AS jsonb),
                    status = :status,
                    created_by_admin_id = :createdByAdminId,
                    updated_by_admin_id = :updatedByAdminId
                WHERE problem_id = :problemId
                """;

        int updated = jdbcTemplate.update(sql, problemParameters(problemId, request));
        if (updated == 0) {
            throw new IllegalArgumentException("Problem not found: " + problemId);
        }
        replaceChildren(problemId, request);
    }

    public void deleteProblem(long problemId) {
        deleteChildren(problemId);
        int updated = jdbcTemplate.update(
                "DELETE FROM public.problems WHERE problem_id = :problemId",
                new MapSqlParameterSource("problemId", problemId)
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Problem not found: " + problemId);
        }
    }

    private List<ChoiceResponse> findChoices(long problemId) {
        String sql = """
                SELECT choice_id, problem_id, choice_no, choice_text, is_correct, choice_config::text AS choice_config
                FROM public.problem_choices
                WHERE problem_id = :problemId
                ORDER BY choice_no ASC, choice_id ASC
                """;

        return jdbcTemplate.query(sql, new MapSqlParameterSource("problemId", problemId), (rs, rowNum) -> {
            long choiceId = rs.getLong("choice_id");
            return new ChoiceResponse(
                    choiceId,
                    rs.getLong("problem_id"),
                    rs.getInt("choice_no"),
                    rs.getString("choice_text"),
                    rs.getInt("is_correct"),
                    readJson(rs.getString("choice_config")),
                    findChoiceAssets(choiceId)
            );
        });
    }

    private List<ProblemAssetResponse> findProblemAssets(long problemId) {
        String sql = """
                SELECT
                    pa.problem_asset_id,
                    pa.problem_id,
                    pa.asset_id,
                    a.asset_type,
                    pa.asset_role,
                    pa.binding_config::text AS binding_config,
                    av.object_key
                FROM public.problem_assets pa
                JOIN public.assets a ON a.asset_id = pa.asset_id
                LEFT JOIN public.asset_versions av ON av.asset_version_id = a.current_version_id
                WHERE pa.problem_id = :problemId
                ORDER BY pa.problem_asset_id ASC
                """;

        return jdbcTemplate.query(sql, new MapSqlParameterSource("problemId", problemId), (rs, rowNum) ->
                new ProblemAssetResponse(
                        rs.getLong("problem_asset_id"),
                        rs.getLong("problem_id"),
                        rs.getLong("asset_id"),
                        rs.getString("asset_type"),
                        rs.getString("asset_role"),
                        readJson(rs.getString("binding_config")),
                        rs.getString("object_key")
                )
        );
    }

    private List<ChoiceAssetResponse> findChoiceAssets(long choiceId) {
        String sql = """
                SELECT
                    ca.choice_asset_id,
                    ca.choice_id,
                    ca.asset_id,
                    a.asset_type,
                    ca.asset_role,
                    ca.binding_config::text AS binding_config,
                    av.object_key
                FROM public.choice_assets ca
                JOIN public.assets a ON a.asset_id = ca.asset_id
                LEFT JOIN public.asset_versions av ON av.asset_version_id = a.current_version_id
                WHERE ca.choice_id = :choiceId
                ORDER BY ca.choice_asset_id ASC
                """;

        return jdbcTemplate.query(sql, new MapSqlParameterSource("choiceId", choiceId), (rs, rowNum) ->
                new ChoiceAssetResponse(
                        rs.getLong("choice_asset_id"),
                        rs.getLong("choice_id"),
                        rs.getLong("asset_id"),
                        rs.getString("asset_type"),
                        rs.getString("asset_role"),
                        readJson(rs.getString("binding_config")),
                        rs.getString("object_key")
                )
        );
    }

    private void replaceChildren(long problemId, ProblemRequest request) {
        deleteChildren(problemId);

        if (request.assets() != null) {
            for (ProblemAssetRequest asset : request.assets()) {
                insertProblemAsset(problemId, asset);
            }
        }

        if (request.choices() != null) {
            for (ChoiceRequest choice : request.choices()) {
                long choiceId = insertChoice(problemId, choice);
                if (choice.assets() != null) {
                    for (ChoiceAssetRequest asset : choice.assets()) {
                        insertChoiceAsset(choiceId, asset);
                    }
                }
            }
        }
    }

    private void deleteChildren(long problemId) {
        jdbcTemplate.update("""
                DELETE FROM public.choice_assets
                WHERE choice_id IN (SELECT choice_id FROM public.problem_choices WHERE problem_id = :problemId)
                """, new MapSqlParameterSource("problemId", problemId));
        jdbcTemplate.update(
                "DELETE FROM public.problem_choices WHERE problem_id = :problemId",
                new MapSqlParameterSource("problemId", problemId)
        );
        jdbcTemplate.update(
                "DELETE FROM public.problem_assets WHERE problem_id = :problemId",
                new MapSqlParameterSource("problemId", problemId)
        );
    }

    private long insertChoice(long problemId, ChoiceRequest choice) {
        String sql = """
                INSERT INTO public.problem_choices (problem_id, choice_no, choice_text, is_correct, choice_config)
                VALUES (:problemId, :choiceNo, :choiceText, :isCorrect, CAST(:choiceConfig AS jsonb))
                """;

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, new MapSqlParameterSource()
                .addValue("problemId", problemId)
                .addValue("choiceNo", choice.choiceNo())
                .addValue("choiceText", choice.choiceText())
                .addValue("isCorrect", choice.isCorrect())
                .addValue("choiceConfig", writeJson(choice.choiceConfig())), keyHolder, new String[]{"choice_id"});
        return keyHolder.getKey().longValue();
    }

    private void insertProblemAsset(long problemId, ProblemAssetRequest asset) {
        String sql = """
                INSERT INTO public.problem_assets (problem_id, asset_id, asset_role, binding_config)
                VALUES (:problemId, :assetId, :assetRole, CAST(:bindingConfig AS jsonb))
                """;
        jdbcTemplate.update(sql, new MapSqlParameterSource()
                .addValue("problemId", problemId)
                .addValue("assetId", asset.assetId())
                .addValue("assetRole", asset.assetRole())
                .addValue("bindingConfig", writeJson(asset.bindingConfig())));
    }

    private void insertChoiceAsset(long choiceId, ChoiceAssetRequest asset) {
        String sql = """
                INSERT INTO public.choice_assets (choice_id, asset_id, asset_role, binding_config)
                VALUES (:choiceId, :assetId, :assetRole, CAST(:bindingConfig AS json))
                """;
        jdbcTemplate.update(sql, new MapSqlParameterSource()
                .addValue("choiceId", choiceId)
                .addValue("assetId", asset.assetId())
                .addValue("assetRole", asset.assetRole())
                .addValue("bindingConfig", writeJson(asset.bindingConfig())));
    }

    private MapSqlParameterSource problemParameters(long problemId, ProblemRequest request) {
        return new MapSqlParameterSource()
                .addValue("problemId", problemId)
                .addValue("gameId", request.gameId())
                .addValue("title", request.title())
                .addValue("difficultyLevel", request.difficultyLevel())
                .addValue("stemText", request.stemText())
                .addValue("questionText", request.questionText())
                .addValue("instructionText", request.instructionText())
                .addValue("timeLimitSeconds", request.timeLimitSeconds())
                .addValue("maxAttempts", request.maxAttempts())
                .addValue("shuffleEnabled", request.shuffleEnabled())
                .addValue("audioEnabled", request.audioEnabled())
                .addValue("contentConfig", writeJson(request.contentConfig()))
                .addValue("ruleConfig", writeJson(request.ruleConfig()))
                .addValue("status", request.status())
                .addValue("createdByAdminId", request.createdByAdminId())
                .addValue("updatedByAdminId", request.updatedByAdminId());
    }

    private Object readJson(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(rawJson, Object.class);
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to parse problem JSON", exception);
        }
    }

    private String writeJson(Object jsonValue) {
        if (jsonValue == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(jsonValue);
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to write problem JSON", exception);
        }
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private Long longObject(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        return null;
    }
}
