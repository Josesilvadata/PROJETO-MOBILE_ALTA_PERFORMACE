package com.projeto.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CadastroRequest(
        @NotBlank(message = "Informe o nome")
        @Size(max = 255, message = "O nome pode ter no máximo 255 caracteres")
        String nome,

        @NotBlank(message = "Informe o email")
        @Email(message = "Email inválido")
        @Size(max = 255, message = "O email pode ter no máximo 255 caracteres")
        String email,

        @NotBlank(message = "Informe a senha")
        @Size(min = 6, max = 72, message = "A senha deve ter entre 6 e 72 caracteres")
        String senha) {
}