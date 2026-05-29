import React, { useState, useEffect } from "react";
import api from "../../api/axios";

export default function ProductList() {
    const [products, setProducts] = useState([]);
    const [productName, setProductName] = useState("");
    const [category, setCategory] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [status, setStatus] = useState({ message: "", type: "" });

    const fetchProducts = async () => {
        try {
            const res = await api.get('/api/v1/products');
            setProducts(res.data.data || []);
        } catch (err) {
            console.error("Fetch error:", err.response?.data || err.message);
            setProducts([]);
        }
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    // Clear status message after 3 seconds
    useEffect(() => {
        if (status.message) {
            const timer = setTimeout(() => setStatus({ message: "", type: "" }), 3000);
            return () => clearTimeout(timer);
        }
    }, [status]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!productName || !category) {
            setStatus({ message: "Please fill in all fields", type: "error" });
            return;
        }

        const payload = { 
            product: productName, 
            category: category 
        };

        const updatePayload = editingId ? { ...payload, id_product: editingId, id: editingId } : payload;

        try {
            if (editingId !== null && editingId !== undefined) {
                await api.put(`/api/v1/products/${editingId}`, updatePayload);
                setStatus({ message: "Product updated successfully", type: "success" });
            } else {
                await api.post("/api/v1/products", payload);
                setStatus({ message: "Product added successfully", type: "success" });
            }
            
            setProductName("");
            setCategory("");
            setEditingId(null);
            fetchProducts();
        } catch (err) {
            console.error("Submit error details:", err.response?.data || err.message);
            const errorMsg = err.response?.data?.message || err.message;
            setStatus({ message: `Failed to ${editingId ? 'update' : 'add'} product: ${errorMsg}`, type: "error" });
        }
    };

    const handleEdit = (product) => {
        setProductName(product.product || "");
        setCategory(product.category || "");
        const productId = product.id || product.id_product;
        setEditingId(productId);
        window.scrollTo(0, 0);
    };

    const handleDelete = async (id) => {
        if (window.confirm("Are you sure you want to delete this product?")) {
            try {
                await api.delete(`/api/v1/products/${id}`);
                setStatus({ message: "Product deleted successfully", type: "success" });
                fetchProducts();
            } catch (err) {
                console.error("Delete error:", err.response?.data || err.message);
                setStatus({ message: "Failed to delete product", type: "error" });
            }
        }
    };

    const cancelEdit = () => {
        setProductName("");
        setCategory("");
        setEditingId(null);
    };

    return (
        <div style={{ padding: 20 }}>
            <h2>{editingId ? "Edit Product" : "Add Product"}</h2>

            {status.message && (
                <div style={{ 
                    padding: '10px', 
                    marginBottom: '20px', 
                    borderRadius: '4px', 
                    backgroundColor: status.type === 'success' ? '#d4edda' : '#f8d7da', 
                    color: status.type === 'success' ? '#155724' : '#721c24',
                    border: `1px solid ${status.type === 'success' ? '#c3e6cb' : '#f5c6cb'}`
                }}>
                    {status.message}
                </div>
            )}

            <form onSubmit={handleSubmit} style={{ marginBottom: "30px", border: "1px solid #ddd", padding: "20px", borderRadius: "8px" }}>
                <div style={{ marginBottom: "10px" }}>
                    <label style={{ display: "block", marginBottom: "5px" }}>Product Name:</label>
                    <input
                        type="text"
                        placeholder="Product Name"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #ccc" }}
                    />
                </div>

                <div style={{ marginBottom: "15px" }}>
                    <label style={{ display: "block", marginBottom: "5px" }}>Category:</label>
                    <input
                        type="text"
                        placeholder="Category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #ccc" }}
                    />
                </div>

                <button 
                    type="submit" 
                    style={{ backgroundColor: "#007bff", color: "white", border: "none", padding: "10px 20px", borderRadius: "4px", cursor: "pointer", marginRight: "10px" }}
                >
                    {editingId ? "Update Product" : "Add Product"}
                </button>
                
                {editingId && (
                    <button 
                        type="button" 
                        onClick={cancelEdit}
                        style={{ backgroundColor: "#6c757d", color: "white", border: "none", padding: "10px 20px", borderRadius: "4px", cursor: "pointer" }}
                    >
                        Cancel
                    </button>
                )}
            </form>

            <div style={{ marginTop: "20px" }}>
                <h2>Product List</h2>
                <table border="1" cellPadding="10" style={{ width: "100%", borderCollapse: "collapse", marginTop: "10px" }}>
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Product</th>
                            <th>Category</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {products.length > 0 ? (
                            products.map((product) => {
                                const productId = product.id || product.id_product;
                                return (
                                    <tr 
                                        key={productId} 
                                        style={{ backgroundColor: editingId === productId ? "#fff3cd" : "transparent" }}
                                    >
                                        <td>{productId}</td>
                                        <td>{product.product}</td>
                                        <td>{product.category}</td>
                                        <td>
                                            <button 
                                                onClick={() => handleEdit(product)}
                                                style={{ 
                                                    marginRight: "10px", 
                                                    backgroundColor: editingId === productId ? "#ffc107" : "#4CAF50", 
                                                    color: "white", 
                                                    border: "none", 
                                                    padding: "5px 10px", 
                                                    cursor: "pointer",
                                                    fontWeight: editingId === productId ? "bold" : "normal"
                                                }}
                                            >
                                                {editingId === productId ? "Editing..." : "Edit"}
                                            </button>
                                            <button 
                                                onClick={() => handleDelete(productId)}
                                                style={{ backgroundColor: "#f44336", color: "white", border: "none", padding: "5px 10px", cursor: "pointer" }}
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan="4" style={{ textAlign: "center" }}>No products found</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
