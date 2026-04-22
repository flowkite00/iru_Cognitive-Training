package com.ssafy.s201.lru.app.infrastructure.repository;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.app.domain.GameDefinition;
import com.ssafy.s201.lru.app.domain.GameType;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class GameDefinitionRepository {

    private static final Map<Long, GameType> GAME_TYPE_BY_GAME_ID = Map.of(
            4L, GameType.N_BACK,
            3L, GameType.SHADOW,
            11L, GameType.RAVEN_MATRIX,
            12L, GameType.RAVEN_PUZZLE,
            2L, GameType.TAP_ON_SOUND,
            9L, GameType.REASONING_SPEECH
    );

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public GameDefinitionRepository(
            NamedParameterJdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public List<GameDefinition> findActiveSupportedGames() {
        String sql = """
                SELECT
                    game_id,
                    problem_count::text AS problem_count,
                    game_config::text AS game_config,
                    sort_order
                FROM public.games
                WHERE is_active = 1
                  AND game_id IN (:gameIds)
                ORDER BY sort_order ASC, game_id ASC
                """;

        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("gameIds", GAME_TYPE_BY_GAME_ID.keySet());

        return jdbcTemplate.query(sql, parameters, (rs, rowNum) -> {
            long gameId = rs.getLong("game_id");
            return new GameDefinition(
                    gameId,
                    GAME_TYPE_BY_GAME_ID.get(gameId),
                    rs.getInt("sort_order"),
                    readJson(rs.getString("problem_count")),
                    readJson(rs.getString("game_config"))
            );
        });
    }

    private JsonNode readJson(String rawJson) {
        try {
            return objectMapper.readTree(rawJson);
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to parse game JSON from database", exception);
        }
    }
}
