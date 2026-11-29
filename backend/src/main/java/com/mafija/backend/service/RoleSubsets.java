package com.mafija.backend.service;

import com.mafija.backend.model.Role;

import java.util.ArrayList;
import java.util.List;

final class RoleSubsets {

    private RoleSubsets() {}

    static List<List<Role>> subsets(List<Role> catalogue, int capacity) {
        var options = new ArrayList<List<Role>>();
        for (int mask = 0; mask < (1 << catalogue.size()); mask++) {
            int size = Integer.bitCount(mask);
            if (size > capacity) {
                continue;
            }
            var subset = new ArrayList<Role>(size);
            for (int index = 0; index < catalogue.size(); index++) {
                if ((mask & (1 << index)) != 0) {
                    subset.add(catalogue.get(index));
                }
            }
            options.add(subset);
        }
        return options;
    }
}
