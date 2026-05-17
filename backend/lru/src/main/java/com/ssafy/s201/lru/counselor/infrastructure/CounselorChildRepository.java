package com.ssafy.s201.lru.counselor.infrastructure;

import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.ChildDetailResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.ChildSummaryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.DeleteTemporarySerialResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.TemporarySerialResponse;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CounselorChildRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public CounselorChildRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Optional<ChildDetailResponse> insertChild(
            long counselorId,
            String name,
            LocalDate birthDate,
            String gender,
            String guardianName,
            String guardianPhone,
            String memo,
            String primarySerialCode,
            String status,
            Integer age
    ) {
        String sql = """
                INSERT INTO public.children (
                    counselor_id,
                    name,
                    birth_date,
                    gender,
                    guardian_name,
                    guardian_phone,
                    memo,
                    primary_serial_code,
                    created_at,
                    status,
                    age
                )
                VALUES (
                    :counselorId,
                    :name,
                    :birthDate,
                    :gender,
                    :guardianName,
                    :guardianPhone,
                    :memo,
                    :primarySerialCode,
                    now(),
                    :status,
                    :age
                )
                RETURNING
                    child_id,
                    counselor_id,
                    name,
                    birth_date,
                    gender,
                    guardian_name,
                    guardian_phone,
                    memo,
                    primary_serial_code,
                    created_at,
                    status,
                    age
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("counselorId", counselorId)
                .addValue("name", name)
                .addValue("birthDate", birthDate)
                .addValue("gender", gender)
                .addValue("guardianName", guardianName)
                .addValue("guardianPhone", guardianPhone)
                .addValue("memo", memo)
                .addValue("primarySerialCode", primarySerialCode)
                .addValue("status", status)
                .addValue("age", age);

        return jdbcTemplate.query(sql, params, (rs, rowNum) -> toChildDetailResponse(rs))
                .stream()
                .findFirst();
    }

    public boolean existsByPrimarySerialCode(String primarySerialCode) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.children
                    WHERE primary_serial_code = :primarySerialCode
                )
                """;

        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("primarySerialCode", primarySerialCode),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public long countChildren(long counselorId, String keyword, String status) {
        StringBuilder sql = new StringBuilder("""
                SELECT COUNT(*)
                FROM public.children
                WHERE counselor_id = :counselorId
                """);

        MapSqlParameterSource params = new MapSqlParameterSource("counselorId", counselorId);
        appendKeywordFilter(sql, params, keyword);
        appendStatusFilter(sql, params, status);

        Long total = jdbcTemplate.queryForObject(sql.toString(), params, Long.class);
        return total == null ? 0L : total;
    }

    public List<ChildSummaryResponse> findChildren(
            long counselorId,
            String keyword,
            String status,
            int page,
            int size
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT
                    child_id,
                    name,
                    birth_date,
                    gender,
                    guardian_name,
                    created_at,
                    status,
                    age
                FROM public.children
                WHERE counselor_id = :counselorId
                """);

        MapSqlParameterSource params = new MapSqlParameterSource("counselorId", counselorId)
                .addValue("limit", size)
                .addValue("offset", page * size);
        appendKeywordFilter(sql, params, keyword);
        appendStatusFilter(sql, params, status);
        sql.append("""
                ORDER BY created_at DESC, child_id DESC
                LIMIT :limit OFFSET :offset
                """);

        return jdbcTemplate.query(sql.toString(), params, (rs, rowNum) -> toChildSummaryResponse(rs));
    }

    public Optional<ChildDetailResponse> findChildById(long childId, long counselorId) {
        String sql = """
                SELECT
                    child_id,
                    counselor_id,
                    name,
                    birth_date,
                    gender,
                    guardian_name,
                    guardian_phone,
                    memo,
                    primary_serial_code,
                    created_at,
                    status,
                    age
                FROM public.children
                WHERE child_id = :childId
                  AND counselor_id = :counselorId
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("counselorId", counselorId);

        return jdbcTemplate.query(sql, params, (rs, rowNum) -> toChildDetailResponse(rs))
                .stream()
                .findFirst();
    }

    public Optional<ChildDetailResponse> updateChild(
            long childId,
            long counselorId,
            String name,
            LocalDate birthDate,
            String gender,
            String guardianName,
            String guardianPhone,
            String memo,
            Integer age
    ) {
        String sql = """
                UPDATE public.children
                SET
                    name = :name,
                    birth_date = :birthDate,
                    gender = :gender,
                    guardian_name = :guardianName,
                    guardian_phone = :guardianPhone,
                    memo = :memo,
                    age = :age
                WHERE child_id = :childId
                  AND counselor_id = :counselorId
                RETURNING
                    child_id,
                    counselor_id,
                    name,
                    birth_date,
                    gender,
                    guardian_name,
                    guardian_phone,
                    memo,
                    primary_serial_code,
                    created_at,
                    status,
                    age
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("counselorId", counselorId)
                .addValue("name", name)
                .addValue("birthDate", birthDate)
                .addValue("gender", gender)
                .addValue("guardianName", guardianName)
                .addValue("guardianPhone", guardianPhone)
                .addValue("memo", memo)
                .addValue("age", age);

        return jdbcTemplate.query(sql, params, (rs, rowNum) -> toChildDetailResponse(rs))
                .stream()
                .findFirst();
    }

    public boolean hasActiveTrainingSession(long childId, long counselorId) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.training_sessions ts
                    JOIN public.children c
                        ON c.child_id = ts.child_id
                    WHERE ts.child_id = :childId
                      AND c.counselor_id = :counselorId
                      AND UPPER(ts.status) IN ('STARTED', 'PROGRESSING')
                )
                """;

        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource()
                        .addValue("childId", childId)
                        .addValue("counselorId", counselorId),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public Optional<ChildDetailResponse> updateChildStatus(long childId, long counselorId, String status) {
        String sql = """
                UPDATE public.children
                SET status = :status
                WHERE child_id = :childId
                  AND counselor_id = :counselorId
                RETURNING
                    child_id,
                    counselor_id,
                    name,
                    birth_date,
                    gender,
                    guardian_name,
                    guardian_phone,
                    memo,
                    primary_serial_code,
                    created_at,
                    status,
                    age
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("counselorId", counselorId)
                .addValue("status", status);

        return jdbcTemplate.query(sql, params, (rs, rowNum) -> toChildDetailResponse(rs))
                .stream()
                .findFirst();
    }

    public Optional<TemporarySerialResponse> findActiveTemporarySerial(long childId) {
        String sql = """
                SELECT
                    temp_serial_id,
                    child_id,
                    issued_by_counselor_id,
                    temp_serial_code,
                    valid_days,
                    status,
                    expires_at,
                    revoked_at,
                    created_at
                FROM public.child_temp_serials
                WHERE child_id = :childId
                  AND status = 'ACTIVE'
                  AND revoked_at IS NULL
                  AND expires_at > now()
                ORDER BY created_at DESC, temp_serial_id DESC
                LIMIT 1
                """;

        return jdbcTemplate.query(
                        sql,
                        new MapSqlParameterSource("childId", childId),
                        (rs, rowNum) -> toTemporarySerialResponse(rs)
                )
                .stream()
                .findFirst();
    }

    public boolean existsByTemporarySerialCode(String tempSerialCode) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.child_temp_serials
                    WHERE temp_serial_code = :tempSerialCode
                )
                """;

        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("tempSerialCode", tempSerialCode),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public Optional<TemporarySerialResponse> insertTemporarySerial(
            long childId,
            long issuedByCounselorId,
            String tempSerialCode,
            int validDays,
            String status,
            LocalDateTime expiresAt
    ) {
        String sql = """
                INSERT INTO public.child_temp_serials (
                    child_id,
                    issued_by_counselor_id,
                    temp_serial_code,
                    valid_days,
                    status,
                    expires_at,
                    created_at
                )
                VALUES (
                    :childId,
                    :issuedByCounselorId,
                    :tempSerialCode,
                    :validDays,
                    :status,
                    :expiresAt,
                    now()
                )
                RETURNING
                    temp_serial_id,
                    child_id,
                    issued_by_counselor_id,
                    temp_serial_code,
                    valid_days,
                    status,
                    expires_at,
                    revoked_at,
                    created_at
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("issuedByCounselorId", issuedByCounselorId)
                .addValue("tempSerialCode", tempSerialCode)
                .addValue("validDays", validDays)
                .addValue("status", status)
                .addValue("expiresAt", expiresAt);

        return jdbcTemplate.query(sql, params, (rs, rowNum) -> toTemporarySerialResponse(rs))
                .stream()
                .findFirst();
    }

    public Optional<DeleteTemporarySerialResponse> deleteActiveTemporarySerial(long childId) {
        String sql = """
                WITH deleted AS (
                    DELETE FROM public.child_temp_serials
                    WHERE temp_serial_id = (
                        SELECT temp_serial_id
                        FROM public.child_temp_serials
                        WHERE child_id = :childId
                          AND status = 'ACTIVE'
                          AND revoked_at IS NULL
                          AND expires_at > now()
                        ORDER BY created_at DESC, temp_serial_id DESC
                        LIMIT 1
                    )
                    RETURNING temp_serial_id, child_id
                )
                SELECT
                    temp_serial_id,
                    child_id,
                    now()::timestamp AS revoked_at
                FROM deleted
                """;

        return jdbcTemplate.query(
                        sql,
                        new MapSqlParameterSource("childId", childId),
                        (rs, rowNum) -> new DeleteTemporarySerialResponse(
                                rs.getLong("temp_serial_id"),
                                rs.getLong("child_id"),
                                localDateTime(rs, "revoked_at")
                        )
                )
                .stream()
                .findFirst();
    }

    private ChildDetailResponse toChildDetailResponse(ResultSet rs) throws SQLException {
        return new ChildDetailResponse(
                rs.getLong("child_id"),
                rs.getLong("counselor_id"),
                rs.getString("name"),
                rs.getObject("birth_date", LocalDate.class),
                rs.getString("gender"),
                rs.getString("guardian_name"),
                rs.getString("guardian_phone"),
                rs.getString("memo"),
                rs.getString("primary_serial_code"),
                localDateTime(rs, "created_at"),
                rs.getString("status"),
                nullableInteger(rs, "age")
        );
    }

    private TemporarySerialResponse toTemporarySerialResponse(ResultSet rs) throws SQLException {
        return new TemporarySerialResponse(
                rs.getLong("temp_serial_id"),
                rs.getLong("child_id"),
                rs.getLong("issued_by_counselor_id"),
                rs.getString("temp_serial_code"),
                nullableInteger(rs, "valid_days"),
                rs.getString("status"),
                localDateTime(rs, "expires_at"),
                localDateTime(rs, "revoked_at"),
                localDateTime(rs, "created_at")
        );
    }

    private ChildSummaryResponse toChildSummaryResponse(ResultSet rs) throws SQLException {
        return new ChildSummaryResponse(
                rs.getLong("child_id"),
                rs.getString("name"),
                rs.getObject("birth_date", LocalDate.class),
                rs.getString("gender"),
                rs.getString("guardian_name"),
                localDateTime(rs, "created_at"),
                rs.getString("status"),
                nullableInteger(rs, "age")
        );
    }

    private void appendKeywordFilter(
            StringBuilder sql,
            MapSqlParameterSource params,
            String keyword
    ) {
        if (keyword == null || keyword.isBlank()) {
            return;
        }
        sql.append(" AND name ILIKE :keyword\n");
        params.addValue("keyword", "%" + keyword.trim() + "%");
    }

    private void appendStatusFilter(
            StringBuilder sql,
            MapSqlParameterSource params,
            String status
    ) {
        if (status == null || status.isBlank() || "ALL".equals(status)) {
            return;
        }
        sql.append(" AND UPPER(status) = :status\n");
        params.addValue("status", status);
    }

    private LocalDateTime localDateTime(ResultSet rs, String column) throws SQLException {
        Timestamp timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    private Integer nullableInteger(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }
}
