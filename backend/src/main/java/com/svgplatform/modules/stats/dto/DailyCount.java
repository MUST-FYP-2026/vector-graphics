package com.svgplatform.modules.stats.dto;

import lombok.Data;
import java.io.Serializable;

@Data
public class DailyCount implements Serializable {
    private String date;
    private Long count;
    public DailyCount() {}
    public DailyCount(String date, Long count) { this.date = date; this.count = count; }
}