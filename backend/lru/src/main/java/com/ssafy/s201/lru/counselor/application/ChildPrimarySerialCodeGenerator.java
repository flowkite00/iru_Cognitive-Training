package com.ssafy.s201.lru.counselor.application;

import java.security.SecureRandom;
import org.springframework.stereotype.Component;

@Component
public class ChildPrimarySerialCodeGenerator {

    private static final String PREFIX = "CH-";
    private static final String CHARACTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final int RANDOM_PART_LENGTH = 8;

    private final SecureRandom secureRandom = new SecureRandom();

    public String generate() {
        StringBuilder builder = new StringBuilder(PREFIX.length() + RANDOM_PART_LENGTH);
        builder.append(PREFIX);
        for (int index = 0; index < RANDOM_PART_LENGTH; index++) {
            builder.append(CHARACTERS.charAt(secureRandom.nextInt(CHARACTERS.length())));
        }
        return builder.toString();
    }
}
