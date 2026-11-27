package com.salao.modules.notasaida;

import com.salao.modules.cliente.Cliente;
import com.salao.modules.pagamento.CondicaoPagamento;
import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

// Campos comuns da Nota de Saída e da Nota de Serviço (fluxo PENDENTE -> CONFERIDA -> CANCELADA)
@MappedSuperclass
@Data
public abstract class DocumentoSaida {

    @EmbeddedId
    private DocumentoSaidaId id;

    // Somente leitura: a coluna cliente_id já faz parte da chave
    @ManyToOne
    @JoinColumn(name = "cliente_id", insertable = false, updatable = false)
    private Cliente cliente;

    @Column(name = "data_emissao", nullable = false)
    private LocalDate dataEmissao;

    // soma de quantidade x valor unitário (antes do desconto)
    @Column(name = "valor_itens", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorItens = BigDecimal.ZERO;

    @Column(name = "valor_desconto", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorDesconto = BigDecimal.ZERO;

    @Column(name = "valor_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorTotal = BigDecimal.ZERO;

    @ManyToOne
    @JoinColumn(name = "condicao_pagamento_id")
    private CondicaoPagamento condicaoPagamento;

    @Column(length = 500)
    private String observacoes;

    @Column(nullable = false, length = 20)
    private String situacao = "PENDENTE";

    @Column(name = "motivo_cancelamento", length = 300)
    private String motivoCancelamento;

    @Column(name = "cancelado_em")
    private LocalDateTime canceladoEm;

    @CreationTimestamp
    @Column(name = "criado_em", updatable = false)
    private LocalDateTime criadoEm;

    @UpdateTimestamp
    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    public abstract List<ItemDocumento> getItens();
}
