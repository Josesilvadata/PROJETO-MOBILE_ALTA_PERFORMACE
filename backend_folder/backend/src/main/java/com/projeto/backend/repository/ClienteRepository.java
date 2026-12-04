package com.projeto.backend.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.projeto.backend.model.Cliente;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {
    Optional<Cliente> findByEmail(String email);

    // usada no cadastro e no login: "Ana@x.com" e "ana@x.com" são a mesma conta
    Optional<Cliente> findFirstByEmailIgnoreCase(String email);
}
