// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ShoeVerification {

    struct Shoe {
        uint id;
        string name;
        string manufacturer;
        string batch;
        bool verified;
    }

    mapping(uint => Shoe) public shoes;

    function addShoe(
        uint _id,
        string memory _name,
        string memory _manufacturer,
        string memory _batch
    ) public {

        shoes[_id] = Shoe(
            _id,
            _name,
            _manufacturer,
            _batch,
            true
        );
    }

    function verifyShoe(uint _id)
        public
        view
        returns(
            string memory,
            string memory,
            string memory,
            bool
        )
    {
        Shoe memory s = shoes[_id];

        return(
            s.name,
            s.manufacturer,
            s.batch,
            s.verified
        );
    }
}