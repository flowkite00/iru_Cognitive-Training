package com.ssafy.s201.lru.counselor.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CounselorAuthRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public CounselorAuthRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public boolean existsByEmail(String email) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.counselors
                    WHERE email = :email
                )
                """;

        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("email", email),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public CounselorRow insert(String email, String passwordHash) {
        String sql = """
                INSERT INTO public.counselors (
                    email,
                    password_hash
                )
                VALUES (
                    :email,
                    :passwordHash
                )
                RETURNING
                    counselor_id,
                    email,
                    created_at
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("email", email)
                .addValue("passwordHash", passwordHash);

        return jdbcTemplate.queryForObject(sql, params, (rs, rowNum) -> toCounselorRow(rs));
    }

    private CounselorRow toCounselorRow(ResultSet rs) throws SQLException {
        return new CounselorRow(
                rs.getLong("counselor_id"),
                rs.getString("email"),
                localDateTime(rs, "created_at")
        );
    }

    private LocalDateTime localDateTime(ResultSet rs, String column) throws SQLException {
        Timestamp timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    public record CounselorRow(
            Long counselorId,
            String email,
            LocalDateTime createdAt
    ) {
    }
}
