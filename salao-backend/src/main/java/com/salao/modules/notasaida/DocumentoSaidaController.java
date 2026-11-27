package com.salao.modules.notasaida;

import com.salao.modules.notaentrada.NotaEntradaCancelamentoDTO;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

// Mesmas rotas para /api/notas-saida e /api/notas-servico; a nota é identificada pela chave inteira na URL
public abstract class DocumentoSaidaController {

    protected abstract DocumentoSaidaService<?> service();

    @GetMapping
    public List<DocumentoSaidaResumoDTO> listar() {
        return service().listar();
    }

    @GetMapping("/existe")
    public Map<String, Boolean> existe(@RequestParam String modelo, @RequestParam String serie,
                                       @RequestParam String numero, @RequestParam Long clienteId) {
        return Map.of("existe", service().existe(new DocumentoSaidaId(modelo, serie, numero, clienteId)));
    }

    @GetMapping("/{modelo}/{serie}/{numero}/{clienteId}")
    public DocumentoSaidaResponseDTO buscar(@PathVariable String modelo, @PathVariable String serie,
                                            @PathVariable String numero, @PathVariable Long clienteId) {
        return service().buscar(new DocumentoSaidaId(modelo, serie, numero, clienteId));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentoSaidaResponseDTO criar(@RequestBody @Valid DocumentoSaidaRequestDTO dto) {
        return service().criar(dto);
    }

    @PutMapping("/{modelo}/{serie}/{numero}/{clienteId}")
    public DocumentoSaidaResponseDTO atualizar(@PathVariable String modelo, @PathVariable String serie,
                                               @PathVariable String numero, @PathVariable Long clienteId,
                                               @RequestBody @Valid DocumentoSaidaRequestDTO dto) {
        return service().atualizar(new DocumentoSaidaId(modelo, serie, numero, clienteId), dto);
    }

    @PostMapping("/{modelo}/{serie}/{numero}/{clienteId}/confirmar")
    public DocumentoSaidaResponseDTO confirmar(@PathVariable String modelo, @PathVariable String serie,
                                               @PathVariable String numero, @PathVariable Long clienteId) {
        return service().confirmar(new DocumentoSaidaId(modelo, serie, numero, clienteId));
    }

    @PostMapping("/{modelo}/{serie}/{numero}/{clienteId}/cancelar")
    public DocumentoSaidaResponseDTO cancelar(@PathVariable String modelo, @PathVariable String serie,
                                              @PathVariable String numero, @PathVariable Long clienteId,
                                              @RequestBody @Valid NotaEntradaCancelamentoDTO dto) {
        return service().cancelar(new DocumentoSaidaId(modelo, serie, numero, clienteId), dto.motivo());
    }
}
