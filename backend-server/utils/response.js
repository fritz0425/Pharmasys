exports.success = (res, data, message = "success") => {
    return res.status(200).json({
        status: "success",
        message,
        data,
    })
};


exports.error = (res, payload = "Error", code = 500) => {
    if (typeof payload === "string") {
        return res.status(code).json({
            status: "error",
            message: payload
        })
    }

    return res.status(code).json({
        status: "error",
        message: payload.message || "Error",
        data: payload
    })
};
