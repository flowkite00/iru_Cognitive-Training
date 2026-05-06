package com.ssafy.s201.lru.v1_0_0.application;

import com.ssafy.s201.lru.global.exception.BusinessException;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1ChildRepository;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1StartChildSessionRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1StartChildSessionResponse;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class V1ChildService {

    private final V1ChildRepository childRepository;

    public V1ChildService(V1ChildRepository childRepository) {
        this.childRepository = childRepository;
    }

    @Transactional
    public V1StartChildSessionResponse startChildSession(V1StartChildSessionRequest request) {
        Integer age = request == null ? null : request.age();
        String affiliation = request == null ? null : normalizeAffiliation(request.affiliation());
        validateAge(age);

        long childId = childRepository.insertChild(age, affiliation);
        return new V1StartChildSessionResponse(
                "started",
                childId,
                age
        );
    }

    private String normalizeAffiliation(String affiliation) {
        if (affiliation == null || affiliation.isBlank()) {
            return null;
        }
        return affiliation.trim();
    }

    private void validateAge(Integer age) {
        if (age == null) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_CHILD_AGE_REQUIRED",
                    "age is required",
                    List.of()
            );
        }
        if (age < 5 || age > 15) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_CHILD_INVALID_AGE",
                    "age must be between 5 and 15",
                    List.of(age)
            );
        }
    }
}
