package com.salao.modules.notasaida;

import java.math.BigDecimal;
import java.time.LocalDate;

// Linha da lista de notas
public record DocumentoSaidaResumoDTO(String modelo, String serie, String numero, Long clienteId, String clienteNome,
                                      LocalDate dataEmissao, BigDecimal valorTotal, String situacao) {
    public static DocumentoSaidaResumoDTO from(DocumentoSaida d) {
        var id = d.getId();
        return new DocumentoSaidaResumoDTO(id.getModelo(), id.getSerie(), id.getNumero(), id.getClienteId(),
                d.getCliente() != null ? d.getCliente().getNome() : null, d.getDataEmissao(), d.getValorTotal(), d.getSituacao());
    }
}
