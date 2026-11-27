package com.salao.modules.notasaida;

import com.salao.modules.transportadora.Transportadora;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

// Nota de Saída (venda de produtos): ao ser conferida, baixa o estoque e gera as contas a receber (tipo PRODUTO)
@Entity
@Table(name = "notas_saida")
@Data
@EqualsAndHashCode(callSuper = true)
public class NotaSaida extends DocumentoSaida {

    @Column(name = "data_saida")
    private LocalDate dataSaida;

    // CIF, FOB ou OUT (outros)
    @Column(name = "tipo_frete", length = 3)
    private String tipoFrete;

    @Column(name = "valor_frete", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorFrete = BigDecimal.ZERO;

    @Column(name = "valor_seguro", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorSeguro = BigDecimal.ZERO;

    @Column(name = "outras_despesas", nullable = false, precision = 12, scale = 2)
    private BigDecimal outrasDespesas = BigDecimal.ZERO;

    @ManyToOne
    @JoinColumn(name = "transportadora_id")
    private Transportadora transportadora;

    @ElementCollection
    @CollectionTable(name = "notas_saida_itens", joinColumns = {
            @JoinColumn(name = "modelo", referencedColumnName = "modelo"),
            @JoinColumn(name = "serie", referencedColumnName = "serie"),
            @JoinColumn(name = "numero", referencedColumnName = "numero"),
            @JoinColumn(name = "cliente_id", referencedColumnName = "cliente_id")})
    @AttributeOverride(name = "itemId", column = @Column(name = "produto_id", nullable = false))
    private List<ItemDocumento> itens = new ArrayList<>();
}
