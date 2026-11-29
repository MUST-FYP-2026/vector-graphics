package com.svgplatform.modules.conversion.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class SvgOptimizeResponse {
    private String optimizedSvg;
    private long originalBytes;
    private long optimizedBytes;
    private long savedBytes;
    private double reductionPercent;

    private int originalPathCount;
    private int originalNodeCount;
    private int originalColorCount;

    private int optimizedPathCount;
    private int optimizedNodeCount;
    private int optimizedColorCount;

    private List<String> appliedRules = new ArrayList<>();
}
