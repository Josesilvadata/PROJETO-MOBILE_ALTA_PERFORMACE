package com.projeto.backend.dto;

import java.util.List;

public record LocalDTO(Long id, String nome, String descricao, String categoria, double[] pos, List<String> tags) {}
