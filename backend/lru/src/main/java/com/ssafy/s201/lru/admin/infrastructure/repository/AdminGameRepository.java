package com.ssafy.s201.lru.admin.infrastructure.repository;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.DomainResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameResponse;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class AdminGameRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public AdminGameRepository(NamedParameterJdbcTemplate jdbcTemplate, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public List<DomainResponse> findDomains() {
        String sql = """
                SELECT domain_id, domain_code, name_ko, sort_order
                FROM public.game_domains
                ORDER BY sort_order ASC, domain_id ASC
                """;

        return jdbcTemplate.query(sql, Map.of(), (rs, rowNum) -> new DomainResponse(
                rs.getLong("domain_id"),
                rs.getString("domain_code"),
                rs.getString("name_ko"),
                rs.getInt("sort_order")
        ));
    }

    public List<GameResponse> findGames() {
        String sql = """
                SELECT
                    g.game_id,
                    g.domain_id,
                    d.domain_code,
                    d.name_ko AS domain_name_ko,
                    g.game_code,
                    g.name_ko,
                    g.problem_model,
                    g.max_difficulty_level,
                    g.problem_count::text AS problem_count,
                    g.game_config::text AS game_config,
                    g.is_active,
                    g.sort_order
                FROM public.games g
                LEFT JOIN public.game_domains d ON d.domain_id = g.domain_id
                ORDER BY g.sort_order ASC, g.game_id ASC
                """;

        return jdbcTemplate.query(sql, Map.of(), (rs, rowNum) -> new GameResponse(
                rs.getLong("game_id"),
                rs.getLong("domain_id"),
                rs.getString("domain_code"),
                rs.getString("domain_name_ko"),
                rs.getString("game_code"),
                rs.getString("name_ko"),
                rs.getString("problem_model"),
                rs.getInt("max_difficulty_level"),
                readJson(rs.getString("problem_count")),
                readJson(rs.getString("game_config")),
                rs.getInt("is_active"),
                rs.getInt("sort_order")
        ));
    }

    public GameResponse findGame(long gameId) {
        return findGames().stream()
                .filter(game -> game.gameId() == gameId)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Game not found: " + gameId));
    }

    public long insertGame(GameRequest request) {
        String sql = """
                INSERT INTO public.games (
                    game_id, domain_id, game_code, name_ko, problem_model, max_difficulty_level,
                    problem_count, game_config, is_active, sort_order
                )
                VALUES (
                    :gameId, :domainId, :gameCode, :nameKo, :problemModel, :maxDifficultyLevel,
                    CAST(:problemCount AS jsonb), CAST(:gameConfig AS jsonb), :isActive, :sortOrder
                )
                """;

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, gameParameters(request.gameId(), request), keyHolder, new String[]{"game_id"});
        return keyHolder.getKey().longValue();
    }

    public void updateGame(long gameId, GameRequest request) {
        String sql = """
                UPDATE public.games
                SET
                    domain_id = :domainId,
                    game_code = :gameCode,
                    name_ko = :nameKo,
                    problem_model = :problemModel,
                    max_difficulty_level = :maxDifficultyLevel,
                    problem_count = CAST(:problemCount AS jsonb),
                    game_config = CAST(:gameConfig AS jsonb),
                    is_active = :isActive,
                    sort_order = :sortOrder
                WHERE game_id = :gameId
                """;

        int updated = jdbcTemplate.update(sql, gameParameters(gameId, request));
        if (updated == 0) {
            throw new IllegalArgumentException("Game not found: " + gameId);
        }
    }

    public void deleteGame(long gameId) {
        int updated = jdbcTemplate.update(
                "DELETE FROM public.games WHERE game_id = :gameId",
                new MapSqlParameterSource("gameId", gameId)
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Game not found: " + gameId);
        }
    }

    private MapSqlParameterSource gameParameters(Long gameId, GameRequest request) {
        return new MapSqlParameterSource()
                .addValue("gameId", gameId)
                .addValue("domainId", request.domainId())
                .addValue("gameCode", request.gameCode())
                .addValue("nameKo", request.nameKo())
                .addValue("problemModel", request.problemModel())
                .addValue("maxDifficultyLevel", request.maxDifficultyLevel())
                .addValue("problemCount", writeJson(request.problemCount()))
                .addValue("gameConfig", writeJson(request.gameConfig()))
                .addValue("isActive", request.isActive())
                .addValue("sortOrder", request.sortOrder());
    }

    private Object readJson(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(rawJson, Object.class);
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to parse game JSON", exception);
        }
    }

    private String writeJson(Object jsonValue) {
        if (jsonValue == null) {
            return "{}";
        }
        try {
            return objectMapper.writeValueAsString(jsonValue);
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to write game JSON", exception);
        }
    }
}
