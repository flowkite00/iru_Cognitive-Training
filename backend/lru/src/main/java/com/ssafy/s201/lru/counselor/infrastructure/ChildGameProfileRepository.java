package com.ssafy.s201.lru.counselor.infrastructure;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ChildGameProfileRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public ChildGameProfileRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Optional<ChildGameProfileRow> findByChildIdAndDomainIdAndGameId(
            long childId,
            long domainId,
            long gameId
    ) {
        String sql = """
                SELECT
                    child_game_profile_id,
                    child_id,
                    domain_id,
                    game_id,
                    difficulty_level
                FROM public.child_game_profiles
                WHERE child_id = :childId
                  AND domain_id = :domainId
                  AND game_id = :gameId
                """;

        List<ChildGameProfileRow> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("domainId", domainId)
                        .addValue("gameId", gameId),
                (rs, rowNum) -> new ChildGameProfileRow(
                        rs.getLong("child_game_profile_id"),
                        rs.getLong("child_id"),
                        rs.getLong("domain_id"),
                        rs.getLong("game_id"),
                        nullableInteger(rs, "difficulty_level")
                )
        );

        if (rows.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(rows.get(0));
    }

    public boolean existsGameInDomain(long domainId, long gameId) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.games
                    WHERE game_id = :gameId
                      AND domain_id = :domainId
                )
                """;

        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource()
                        .addValue("domainId", domainId)
                        .addValue("gameId", gameId),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public Optional<ChildGameProfileRow> insert(
            long childId,
            long domainId,
            long gameId,
            int difficultyLevel
    ) {
        String sql = """
                INSERT INTO public.child_game_profiles (
                    child_id,
                    domain_id,
                    game_id,
                    difficulty_level,
                    created_at,
                    updated_at
                )
                VALUES (
                    :childId,
                    :domainId,
                    :gameId,
                    :difficultyLevel,
                    now(),
                    now()
                )
                RETURNING
                    child_game_profile_id,
                    child_id,
                    domain_id,
                    game_id,
                    difficulty_level
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("domainId", domainId)
                .addValue("gameId", gameId)
                .addValue("difficultyLevel", difficultyLevel);

        return jdbcTemplate.query(
                sql,
                params,
                (rs, rowNum) -> new ChildGameProfileRow(
                        rs.getLong("child_game_profile_id"),
                        rs.getLong("child_id"),
                        rs.getLong("domain_id"),
                        rs.getLong("game_id"),
                        nullableInteger(rs, "difficulty_level")
                )
        ).stream().findFirst();
    }

    public Optional<ChildGameProfileRow> updateDifficultyLevel(
            long childGameProfileId,
            int difficultyLevel
    ) {
        String sql = """
                UPDATE public.child_game_profiles
                SET difficulty_level = :difficultyLevel,
                    updated_at = now()
                WHERE child_game_profile_id = :childGameProfileId
                RETURNING
                    child_game_profile_id,
                    child_id,
                    domain_id,
                    game_id,
                    difficulty_level
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childGameProfileId", childGameProfileId)
                        .addValue("difficultyLevel", difficultyLevel),
                (rs, rowNum) -> new ChildGameProfileRow(
                        rs.getLong("child_game_profile_id"),
                        rs.getLong("child_id"),
                        rs.getLong("domain_id"),
                        rs.getLong("game_id"),
                        nullableInteger(rs, "difficulty_level")
                )
        ).stream().findFirst();
    }

    private Integer nullableInteger(java.sql.ResultSet rs, String column) throws java.sql.SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }

    public record ChildGameProfileRow(
            Long childGameProfileId,
            Long childId,
            Long domainId,
            Long gameId,
            Integer difficultyLevel
    ) {
    }
}
