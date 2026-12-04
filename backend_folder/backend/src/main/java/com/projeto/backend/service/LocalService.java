package com.projeto.backend.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import com.projeto.backend.dto.LocalDTO;

@Service
public class LocalService {

    private static final String BASE = """
            SELECT l.id, l.nome, l.descricao, l.categoria,
                   ST_Y(l.localizacao) AS latitude,
                   ST_X(l.localizacao) AS longitude,
                   d.nome AS dimensao, n.nivel
            FROM locais l
            LEFT JOIN local_niveis_sensoriais n ON n.local_id = l.id
            LEFT JOIN dimensoes_sensoriais d ON d.id = n.dimensao_id
            """;

    private final JdbcTemplate jdbc;

    public LocalService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<LocalDTO> listar() {
        return consultar("", new Object[0]);
    }

    public List<LocalDTO> listarFavoritos(Long usuarioId) {
        return consultar("WHERE l.id IN (SELECT f.local_id FROM favoritos f WHERE f.usuario_id = ?) ",
                new Object[] { usuarioId });
    }

    public boolean existe(Long localId) {
        Integer total = jdbc.queryForObject("SELECT COUNT(*) FROM locais WHERE id = ?", Integer.class, localId);
        return total != null && total > 0;
    }

    private List<LocalDTO> consultar(String filtro, Object[] args) {
        List<Map<String, Object>> linhas = jdbc.queryForList(BASE + filtro + "ORDER BY l.id", args);

        Map<Long, LocalDTO> locais = new LinkedHashMap<>();
        Map<Long, List<String>> tags = new LinkedHashMap<>();

        for (Map<String, Object> linha : linhas) {
            Long id = ((Number) linha.get("id")).longValue();
            List<String> listaTags = tags.computeIfAbsent(id, k -> new ArrayList<>());

            if (!locais.containsKey(id)) {
                double lat = ((Number) linha.get("latitude")).doubleValue();
                double lng = ((Number) linha.get("longitude")).doubleValue();
                locais.put(id, new LocalDTO(id, (String) linha.get("nome"),
                        (String) linha.get("descricao"), (String) linha.get("categoria"),
                        new double[] { lat, lng }, listaTags));
            }

            String tag = paraTag((String) linha.get("dimensao"), (String) linha.get("nivel"));
            if (tag != null) {
                listaTags.add(tag);
            }
        }
        return new ArrayList<>(locais.values());
    }

    private String paraTag(String dimensao, String nivel) {
        if (dimensao == null || !"baixo".equals(nivel)) {
            return null;
        }
        return switch (dimensao) {
            case "Ruído" -> "Baixo ruído";
            case "Iluminação" -> "Luz suave";
            case "Movimento de pessoas" -> "Sem multidão";
            default -> null;
        };
    }
}