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

    public Optional<ChildGameProfileRow> findByChildIdAndGameId(
            long childId,
            long gameId
    ) {
        String sql = """
                SELECT
                    child_game_profile_id,
                    child_id,
                    game_id,
                    difficulty_level
                FROM public.child_game_profiles
                WHERE child_id = :childId
                  AND game_id = :gameId
                """;

        List<ChildGameProfileRow> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("gameId", gameId),
                (rs, rowNum) -> new ChildGameProfileRow(
                        rs.getLong("child_game_profile_id"),
                        rs.getLong("child_id"),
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

    public List<GameStageRow> findGameStagesByChildId(long childId) {
        String sql = """
                SELECT
                    gd.domain_id,
                    gd.name_ko AS domain_name,
                    g.game_id,
                    g.name_ko AS game_name,
                    COALESCE(cgp.difficulty_level, 0) AS difficulty_level,
                    g.max_difficulty_level
                FROM public.games g
                JOIN public.game_domains gd
                  ON gd.domain_id = g.domain_id
                LEFT JOIN public.child_game_profiles cgp
                  ON cgp.game_id = g.game_id
                 AND cgp.child_id = :childId
                WHERE g.is_active = 1
                ORDER BY gd.sort_order ASC, g.sort_order ASC, g.game_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("childId", childId),
                (rs, rowNum) -> new GameStageRow(
                        rs.getLong("domain_id"),
                        rs.getString("domain_name"),
                        rs.getLong("game_id"),
                        rs.getString("game_name"),
                        nullableInteger(rs, "difficulty_level"),
                        nullableInteger(rs, "max_difficulty_level")
                )
        );
    }

    public Optional<ChildGameProfileRow> insert(
            long childId,
            long gameId,
            int difficultyLevel,
            long updatedByCounselorId
    ) {
        String sql = """
                INSERT INTO public.child_game_profiles (
                    child_id,
                    game_id,
                    difficulty_level,
                    updated_by_counselor_id
                )
                VALUES (
                    :childId,
                    :gameId,
                    :difficultyLevel,
                    :updatedByCounselorId
                )
                RETURNING
                    child_game_profile_id,
                    child_id,
                    game_id,
                    difficulty_level
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("gameId", gameId)
                .addValue("difficultyLevel", difficultyLevel)
                .addValue("updatedByCounselorId", updatedByCounselorId);

        return jdbcTemplate.query(
                sql,
                params,
                (rs, rowNum) -> new ChildGameProfileRow(
                        rs.getLong("child_game_profile_id"),
                        rs.getLong("child_id"),
                        rs.getLong("game_id"),
                        nullableInteger(rs, "difficulty_level")
                )
        ).stream().findFirst();
    }

    public Optional<ChildGameProfileRow> updateDifficultyLevel(
            long childGameProfileId,
            int difficultyLevel,
            long updatedByCounselorId
    ) {
        String sql = """
                UPDATE public.child_game_profiles
                SET difficulty_level = :difficultyLevel,
                    updated_by_counselor_id = :updatedByCounselorId
                WHERE child_game_profile_id = :childGameProfileId
                RETURNING
                    child_game_profile_id,
                    child_id,
                    game_id,
                    difficulty_level
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("childGameProfileId", childGameProfileId)
                        .addValue("difficultyLevel", difficultyLevel)
                        .addValue("updatedByCounselorId", updatedByCounselorId),
                (rs, rowNum) -> new ChildGameProfileRow(
                        rs.getLong("child_game_profile_id"),
                        rs.getLong("child_id"),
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
            Long gameId,
            Integer difficultyLevel
    ) {
    }

    public record GameStageRow(
            Long domainId,
            String domainName,
            Long gameId,
            String gameName,
            Integer difficultyLevel,
            Integer maxDifficultyLevel
    ) {
    }
}
