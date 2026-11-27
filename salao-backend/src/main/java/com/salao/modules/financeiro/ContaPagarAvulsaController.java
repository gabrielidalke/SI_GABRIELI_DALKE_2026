package com.salao.modules.financeiro;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/contas-pagar-avulsa")
@RequiredArgsConstructor
public class ContaPagarAvulsaController {

    private final ContaPagarAvulsaService service;

    @GetMapping
    public List<ContaPagarAvulsaResumoDTO> listar() {
        return service.listar();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ContaPagarAvulsaResumoDTO criar(@RequestBody @Valid ContaPagarAvulsaRequestDTO dto) {
        return service.criar(dto);
    }

    // a conta avulsa não tem ID: é identificada por Fornecedor + Modelo + Série + Número
    @PostMapping("/{fornecedorId}/{modelo}/{serie}/{numero}/cancelar")
    public ContaPagarAvulsaResumoDTO cancelar(@PathVariable Long fornecedorId, @PathVariable String modelo,
                                              @PathVariable String serie, @PathVariable String numero) {
        return service.cancelar(fornecedorId, modelo, serie, numero);
    }
}
