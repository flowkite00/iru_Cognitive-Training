package com.ssafy.s201.lru.admin.infrastructure.repository;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.DomainRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.DomainResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameResponse;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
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

    public DomainResponse findDomain(long domainId) {
        return findDomains().stream()
                .filter(domain -> domain.domainId() == domainId)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Domain not found: " + domainId));
    }

    public long insertDomain(DomainRequest request) {
        long domainId = request.domainId() == null ? nextId("game_domains", "domain_id") : request.domainId();
        String sql = """
                INSERT INTO public.game_domains (domain_id, domain_code, name_ko, sort_order)
                VALUES (:domainId, :domainCode, :nameKo, :sortOrder)
                """;

        jdbcTemplate.update(sql, domainParameters(domainId, request));
        return domainId;
    }

    public void updateDomain(long domainId, DomainRequest request) {
        String sql = """
                UPDATE public.game_domains
                SET domain_code = :domainCode,
                    name_ko = :nameKo,
                    sort_order = :sortOrder
                WHERE domain_id = :domainId
                """;

        int updated = jdbcTemplate.update(sql, domainParameters(domainId, request));
        if (updated == 0) {
            throw new IllegalArgumentException("Domain not found: " + domainId);
        }
    }

    public void deleteDomain(long domainId) {
        int updated = jdbcTemplate.update(
                "DELETE FROM public.game_domains WHERE domain_id = :domainId",
                new MapSqlParameterSource("domainId", domainId)
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Domain not found: " + domainId);
        }
    }

    public List<GameResponse> findGames() {
        return findGames(null);
    }

    public List<GameResponse> findGames(Long domainId) {
        StringBuilder sql = new StringBuilder("""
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
                WHERE 1 = 1
                """);

        MapSqlParameterSource parameters = new MapSqlParameterSource();
        if (domainId != null) {
            sql.append(" AND g.domain_id = :domainId\n");
            parameters.addValue("domainId", domainId);
        }
        sql.append(" ORDER BY g.sort_order ASC, g.game_id ASC\n");

        return jdbcTemplate.query(sql.toString(), parameters, (rs, rowNum) -> new GameResponse(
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
        long gameId = request.gameId() == null ? nextId("games", "game_id") : request.gameId();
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

        jdbcTemplate.update(sql, gameParameters(gameId, request));
        return gameId;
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

    private MapSqlParameterSource domainParameters(Long domainId, DomainRequest request) {
        return new MapSqlParameterSource()
                .addValue("domainId", domainId)
                .addValue("domainCode", request.domainCode())
                .addValue("nameKo", request.nameKo())
                .addValue("sortOrder", request.sortOrder());
    }

    private long nextId(String tableName, String idColumn) {
        String sql = "SELECT COALESCE(MAX(%s), 0) + 1 FROM public.%s".formatted(idColumn, tableName);
        Long nextId = jdbcTemplate.queryForObject(sql, Map.of(), Long.class);
        return nextId == null ? 1L : nextId;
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
