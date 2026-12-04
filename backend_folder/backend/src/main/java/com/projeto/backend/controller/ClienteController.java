package com.projeto.backend.controller;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.projeto.backend.dto.CadastroRequest;
import com.projeto.backend.dto.LoginRequest;
import com.projeto.backend.model.Cliente;
import com.projeto.backend.repository.ClienteRepository;
import com.projeto.backend.security.JwtService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class ClienteController {

    private final ClienteRepository repository;
    private final BCryptPasswordEncoder encoder;
    private final JwtService jwtService;

    public ClienteController(ClienteRepository repository,
                             BCryptPasswordEncoder encoder,
                             JwtService jwtService) {
        this.repository = repository;
        this.encoder = encoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/cadastro")
    public ResponseEntity<?> cadastrar(@Valid @RequestBody CadastroRequest req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);

        if (repository.findFirstByEmailIgnoreCase(email).isPresent()) {
            return ResponseEntity.status(409).body(Map.of("erro", "Email já cadastrado"));
        }

        Cliente cliente = new Cliente();
        cliente.setNome(req.nome().trim());
        cliente.setEmail(email);
        cliente.setSenhaHash(encoder.encode(req.senha()));
        repository.save(cliente); // se dois cadastros chegarem juntos, o banco recusa o duplicado (409 no GlobalExceptionHandler)

        return ResponseEntity.status(201).body(Map.of("mensagem", "Cliente cadastrado com sucesso"));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req) {
        Optional<Cliente> cliente = repository.findFirstByEmailIgnoreCase(req.email().trim());

        if (cliente.isEmpty() || !encoder.matches(req.senha(), cliente.get().getSenhaHash())) {
            return ResponseEntity.status(401).body(Map.of("erro", "Email ou senha inválidos"));
        }

        return ResponseEntity.ok(Map.of(
                "mensagem", "Login realizado com sucesso",
                "token", jwtService.gerarToken(cliente.get()),
                "id", cliente.get().getId(),
                "nome", cliente.get().getNome()
        ));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication auth) {
        Optional<Cliente> c = repository.findByEmail(auth.getName());
        if (c.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("erro", "Usuário não encontrado"));
        }
        return ResponseEntity.ok(Map.of(
                "id", c.get().getId(),
                "nome", c.get().getNome(),
                "email", c.get().getEmail()
        ));
    }
}
