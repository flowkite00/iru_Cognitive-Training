package com.ssafy.s201.lru.counselor.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Optional;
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

    public Optional<AuthCounselorRow> findAuthByEmail(String email) {
        String sql = """
                SELECT
                    counselor_id,
                    email,
                    password_hash,
                    created_at
                FROM public.counselors
                WHERE email = :email
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("email", email),
                (rs, rowNum) -> toAuthCounselorRow(rs)
        ).stream().findFirst();
    }

    public Optional<CounselorRow> findById(Long counselorId) {
        String sql = """
                SELECT
                    counselor_id,
                    email,
                    created_at
                FROM public.counselors
                WHERE counselor_id = :counselorId
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("counselorId", counselorId),
                (rs, rowNum) -> toCounselorRow(rs)
        ).stream().findFirst();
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

    private AuthCounselorRow toAuthCounselorRow(ResultSet rs) throws SQLException {
        return new AuthCounselorRow(
                rs.getLong("counselor_id"),
                rs.getString("email"),
                rs.getString("password_hash"),
                localDateTime(rs, "created_at")
        );
    }

    public record CounselorRow(
            Long counselorId,
            String email,
            LocalDateTime createdAt
    ) {
    }

    public record AuthCounselorRow(
            Long counselorId,
            String email,
            String passwordHash,
            LocalDateTime createdAt
    ) {
    }
}
