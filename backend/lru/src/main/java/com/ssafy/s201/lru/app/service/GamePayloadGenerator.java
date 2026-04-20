package com.ssafy.s201.lru.app.service;

import com.ssafy.s201.lru.app.dto.GameType;

public interface GamePayloadGenerator<T> {

    GameType supports();

    Object generate(T config);
}
