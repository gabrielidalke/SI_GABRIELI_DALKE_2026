package com.salao.modules.financeiro;

import com.salao.modules.fornecedor.Fornecedor;
import com.salao.modules.pagamento.FormaPagamento;
import com.salao.modules.pagamento.Parcela;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "contas_pagar")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ContasPagar {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 200)
    private String descricao;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal valor;

    @Column(name = "data_vencimento", nullable = false)
    private LocalDate dataVencimento;

    @Column(name = "data_pagamento")
    private LocalDate dataPagamento;

    // Termos da condição de pagamento, copiados quando a conta é lançada
    @Builder.Default
    @Column(name = "percentual_desconto", nullable = false, precision = 5, scale = 2)
    private BigDecimal percentualDesconto = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "percentual_multa", nullable = false, precision = 5, scale = 2)
    private BigDecimal percentualMulta = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "percentual_juro", nullable = false, precision = 5, scale = 2)
    private BigDecimal percentualJuro = BigDecimal.ZERO;

    // Resultado da baixa (ver CalculoBaixa)
    @Builder.Default
    @Column(name = "valor_desconto", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorDesconto = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "valor_multa", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorMulta = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "valor_juro", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorJuro = BigDecimal.ZERO;

    @Column(name = "valor_pago", precision = 12, scale = 2)
    private BigDecimal valorPago;

    @Builder.Default
    @Column(length = 20)
    private String situacao = "ABERTA";

    @Builder.Default
    private Boolean ativo = true;

    // Conta gerada pela confirmação de uma Nota de Entrada (as quatro colunas da chave vêm juntas)
    public boolean veioDeNota() {
        return notaNumero != null;
    }

    @CreationTimestamp
    @Column(name = "criado_em", updatable = false)
    private LocalDateTime criadoEm;

    @UpdateTimestamp
    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    @ManyToOne
    @JoinColumn(name = "fornecedor_id")
    private Fornecedor fornecedor;

    @ManyToOne
    @JoinColumn(name = "parcela_id")
    private Parcela parcela;

    // Forma com que a conta será paga (na conta da nota vem da forma escolhida na nota)
    @ManyToOne
    @JoinColumn(name = "forma_pagamento_id")
    private FormaPagamento formaPagamento;

    // Nota de Entrada que originou a conta (chave composta; nulos quando a conta foi lançada manualmente)
    @Column(name = "nota_numero")
    private Integer notaNumero;

    @Column(name = "nota_serie")
    private Integer notaSerie;

    @Column(name = "nota_modelo")
    private Integer notaModelo;

    @Column(name = "nota_fornecedor_id")
    private Long notaFornecedorId;

    // Conta a Pagar Avulsa: documento do fornecedor sem nota de entrada (Modelo + Série + Número + Fornecedor),
    // uma conta por parcela; nulos nas contas de nota e nas lançadas uma a uma
    @Column(name = "avulsa_modelo", length = 3)
    private String avulsaModelo;

    @Column(name = "avulsa_serie", length = 3)
    private String avulsaSerie;

    @Column(name = "avulsa_numero", length = 9)
    private String avulsaNumero;

    @Column(name = "data_emissao")
    private LocalDate dataEmissao;

    @Column(name = "numero_parcela")
    private Integer numeroParcela;

    @Column(name = "total_parcelas")
    private Integer totalParcelas;

    @Column(length = 500)
    private String observacoes;

    public boolean ehAvulsa() {
        return avulsaNumero != null;
    }
}
