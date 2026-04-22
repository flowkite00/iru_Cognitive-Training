package com.ssafy.s201.lru.app.service;

import com.ssafy.s201.lru.app.dto.GameDefinition;
import com.ssafy.s201.lru.app.repository.GameDefinitionRepository;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class GameDefinitionService {

    private final GameDefinitionRepository gameDefinitionRepository;

    public GameDefinitionService(GameDefinitionRepository gameDefinitionRepository) {
        this.gameDefinitionRepository = gameDefinitionRepository;
    }

    public List<GameDefinition> getActiveSupportedGames() {
        return gameDefinitionRepository.findActiveSupportedGames();
    }
}
