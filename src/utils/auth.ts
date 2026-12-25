// Utilitário para obter o restaurantId do usuário logado
export const getRestaurantId = (): number | null => {
    try {
        const userStr = localStorage.getItem('pdv_user');
        if (!userStr) return null;
        const user = JSON.parse(userStr);
        return user.restaurantId ? Number(user.restaurantId) : null;
    } catch {
        return null;
    }
};

// Retorna o query param ?rid=X ou string vazia
export const getRidParam = (prefix = '?'): string => {
    const rid = getRestaurantId();
    return rid ? `${prefix}rid=${rid}` : '';
};

// Retorna o query param para concatenar após outros params (&rid=X)
export const getRidAnd = (): string => {
    const rid = getRestaurantId();
    return rid ? `&rid=${rid}` : '';
};
