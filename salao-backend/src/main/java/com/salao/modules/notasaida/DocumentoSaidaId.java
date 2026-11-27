package com.salao.modules.notasaida;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

// Nota de Saída e Nota de Serviço NÃO têm ID: são identificadas por Modelo + Série + Número + Cliente.
// Modelo, série e número são texto (como no projeto de referência); a série tem no máximo 3 dígitos.
@Embeddable
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DocumentoSaidaId implements Serializable {

    @Column(length = 3, nullable = false)
    private String modelo;

    @Column(length = 3, nullable = false)
    private String serie;

    @Column(length = 9, nullable = false)
    private String numero;

    @Column(name = "cliente_id", nullable = false)
    private Long clienteId;

    public String descricao() {
        return numero + "/" + serie + " (mod. " + modelo + ")";
    }
}
