package com.salao.modules.notasaida;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.ArrayList;
import java.util.List;

// Nota de Serviço: ao ser conferida, gera as contas a receber (tipo SERVICO); não mexe no estoque
@Entity
@Table(name = "notas_servico")
@Data
@EqualsAndHashCode(callSuper = true)
public class NotaServico extends DocumentoSaida {

    @ElementCollection
    @CollectionTable(name = "notas_servico_itens", joinColumns = {
            @JoinColumn(name = "modelo", referencedColumnName = "modelo"),
            @JoinColumn(name = "serie", referencedColumnName = "serie"),
            @JoinColumn(name = "numero", referencedColumnName = "numero"),
            @JoinColumn(name = "cliente_id", referencedColumnName = "cliente_id")})
    @AttributeOverride(name = "itemId", column = @Column(name = "servico_id", nullable = false))
    private List<ItemDocumento> itens = new ArrayList<>();
}
