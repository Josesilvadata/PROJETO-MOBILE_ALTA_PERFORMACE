package com.projeto.backend.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.projeto.backend.dto.LocalDTO;
import com.projeto.backend.model.Cliente;
import com.projeto.backend.repository.ClienteRepository;
import com.projeto.backend.service.LocalService;

// Favoritos do usuário logado (tabela "favoritos"). Todas as rotas exigem o token.
@RestController
@RequestMapping("/api/favoritos")
public class FavoritoController {

    private final JdbcTemplate jdbc;
    private final ClienteRepository clientes;
    private final LocalService locais;

    public FavoritoController(JdbcTemplate jdbc, ClienteRepository clientes, LocalService locais) {
        this.jdbc = jdbc;
        this.clientes = clientes;
        this.locais = locais;
    }

    @GetMapping
    public List<LocalDTO> listar(Authentication auth) {
        return locais.listarFavoritos(usuarioId(auth));
    }

    // PUT é idempotente: favoritar duas vezes o mesmo local não dá erro
    @PutMapping("/{localId}")
    public ResponseEntity<?> adicionar(@PathVariable Long localId, Authentication auth) {
        Long usuarioId = usuarioId(auth);
        if (!locais.existe(localId)) {
            return ResponseEntity.status(404).body(Map.of("erro", "Local não encontrado"));
        }
        jdbc.update("INSERT INTO favoritos (usuario_id, local_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
                usuarioId, localId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{localId}")
    public ResponseEntity<Void> remover(@PathVariable Long localId, Authentication auth) {
        jdbc.update("DELETE FROM favoritos WHERE usuario_id = ? AND local_id = ?", usuarioId(auth), localId);
        return ResponseEntity.noContent().build();
    }

    private Long usuarioId(Authentication auth) {
        return clientes.findByEmail(auth.getName())
                .map(Cliente::getId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuário não encontrado"));
    }
}