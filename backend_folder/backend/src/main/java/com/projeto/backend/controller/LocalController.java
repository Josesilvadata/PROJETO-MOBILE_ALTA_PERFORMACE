package com.projeto.backend.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.projeto.backend.dto.LocalDTO;
import com.projeto.backend.service.LocalService;

@RestController
@RequestMapping("/api/locais")
public class LocalController {

    private final LocalService locais;

    public LocalController(LocalService locais) {
        this.locais = locais;
    }

    @GetMapping
    public List<LocalDTO> listar() {
        return locais.listar();
    }
}