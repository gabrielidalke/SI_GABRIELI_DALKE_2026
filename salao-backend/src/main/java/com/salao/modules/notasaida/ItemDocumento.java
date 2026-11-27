package com.salao.modules.notasaida;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

// Item da nota: produto (Nota de Saída) ou serviço (Nota de Serviço). A coluna de "itemId" é renomeada
// em cada nota (produto_id / servico_id); o nome fica gravado como era na emissão.
@Embeddable
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ItemDocumento {

    private Long itemId;

    @Column(name = "descricao", length = 150, nullable = false)
    private String descricao;

    @Column(nullable = false)
    private Integer quantidade;

    @Column(name = "valor_unitario", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorUnitario;

    @Column(name = "desconto_percentual", nullable = false, precision = 5, scale = 2)
    private BigDecimal descontoPercentual;

    // o desconto sai do valor unitário (R$ por unidade); desconto_valor = desconto unitário x quantidade
    @Column(name = "desconto_unitario", nullable = false, precision = 12, scale = 2)
    private BigDecimal descontoUnitario;

    @Column(name = "desconto_valor", nullable = false, precision = 12, scale = 2)
    private BigDecimal descontoValor;

    @Column(name = "valor_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorTotal;
}
