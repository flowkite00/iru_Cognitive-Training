package com.ssafy.s201.lru.app.application.port;

import com.ssafy.s201.lru.app.domain.GameType;

public interface GamePayloadGenerator<T> {

    GameType supports();

    Object generate(T config);
}
